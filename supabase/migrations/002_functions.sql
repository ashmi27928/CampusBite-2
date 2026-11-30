-- Helper role checks (security definer avoids RLS recursion)
create or replace function is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin' and is_active)
$$;

create or replace function is_vendor_of(p_outlet uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from outlet_vendors ov join profiles p on p.id = ov.user_id
    where ov.outlet_id = p_outlet and ov.user_id = auth.uid() and p.role = 'vendor' and p.is_active)
$$;

-- Ensure slots exist for an outlet/date (server-side; clients cannot insert slots).
-- Skips past slots and closed days. Timezone is campus-local (Asia/Kolkata).
create or replace function ensure_slots(p_outlet uuid, p_date date) returns void
language plpgsql security definer set search_path = public as $$
declare o outlets%rowtype; t time; end_t time; now_local timestamp := (now() at time zone 'Asia/Kolkata');
begin
  select * into o from outlets where id = p_outlet and is_active;
  if not found then return; end if;
  if not (extract(dow from p_date)::int = any(o.operating_days)) then return; end if;
  t := o.opening_time;
  while t + make_interval(mins => o.slot_interval_minutes) <= o.closing_time loop
    insert into pickup_slots(outlet_id, date, slot_start, slot_end, max_orders)
    values (p_outlet, p_date, t, t + make_interval(mins => o.slot_interval_minutes), o.max_orders_per_slot)
    on conflict (outlet_id, date, slot_start) do nothing;
    t := t + make_interval(mins => o.slot_interval_minutes);
  end loop;
end $$;

-- Pure scheduling helper: when must the kitchen start?
-- Workload = sum(prep_minutes * qty); the kitchen works prep in parallel up to preparation_capacity
-- minutes of work per slot interval, so large orders get proportionally longer lead time.
create or replace function compute_prep_start(p_pickup timestamptz, p_total_prep_minutes int, p_capacity int, p_slot_interval int, p_slot_prep_load int)
returns timestamptz language sql immutable as $$
  select p_pickup - make_interval(mins =>
    greatest(1, ceil((p_total_prep_minutes + p_slot_prep_load)::numeric / greatest(p_capacity,1) * p_slot_interval)::int));
$$;

-- Atomic order creation. Prices/availability/capacity are all validated here, inside one transaction.
-- Row lock on the slot (FOR UPDATE) serialises concurrent bookings of the final seat.
-- Called ONLY by the create-order edge function (service role); execute revoked from clients.
create or replace function create_order_atomic(
  p_student uuid, p_outlet uuid, p_slot uuid, p_items jsonb,
  p_payment_method payment_method, p_instructions text, p_idempotency_key text
) returns orders language plpgsql security definer set search_path = public as $$
declare
  o outlets%rowtype; s pickup_slots%rowtype; ord orders%rowtype;
  it jsonb; mi menu_items%rowtype; qty int;
  v_sub numeric(10,2) := 0; v_prep int := 0; v_fee numeric(10,2); v_fee_pct numeric := 0;
  v_pickup timestamptz; v_active boolean;
begin
  -- idempotency: refresh/double-submit returns the same order
  if p_idempotency_key is not null then
    select * into ord from orders where student_id = p_student and idempotency_key = p_idempotency_key;
    if found then return ord; end if;
  end if;

  select * into o from outlets where id = p_outlet;
  if not found or not o.is_active then raise exception 'OUTLET_UNAVAILABLE'; end if;
  if o.is_temporarily_closed then raise exception 'OUTLET_CLOSED'; end if;

  select * into s from pickup_slots where id = p_slot and outlet_id = p_outlet for update;
  if not found then raise exception 'SLOT_NOT_FOUND'; end if;

  v_pickup := ((s.date + s.slot_start) at time zone 'Asia/Kolkata');
  if v_pickup <= now() then raise exception 'SLOT_IN_PAST'; end if;
  if s.reserved_orders >= s.max_orders then raise exception 'SLOT_FULL'; end if;

  for it in select * from jsonb_array_elements(p_items) loop
    qty := (it->>'quantity')::int;
    if qty is null or qty < 1 or qty > 20 then raise exception 'INVALID_QUANTITY'; end if;
    select * into mi from menu_items where id = (it->>'menu_item_id')::uuid and outlet_id = p_outlet;
    if not found then raise exception 'ITEM_NOT_FOUND'; end if;
    if not mi.is_available then raise exception 'ITEM_UNAVAILABLE:%', mi.name; end if;
    v_sub := v_sub + mi.price * qty;
    v_prep := v_prep + mi.preparation_minutes * qty;
  end loop;
  if v_sub <= 0 and jsonb_array_length(p_items) = 0 then raise exception 'EMPTY_CART'; end if;

  -- kitchen capacity: refuse if slot's prep load + this order exceeds capacity for the interval
  if s.reserved_prep_minutes + v_prep > o.preparation_capacity * 2 and s.reserved_orders > 0 then
    raise exception 'KITCHEN_CAPACITY_EXCEEDED';
  end if;

  select coalesce(value::numeric, 0) into v_fee_pct from platform_settings where key = 'platform_fee_percent';
  v_fee := round(v_sub * coalesce(v_fee_pct,0) / 100, 2);

  insert into orders(order_number, student_id, outlet_id, pickup_slot_id, subtotal, platform_fee, total_amount,
                     payment_method, payment_status, order_status, special_instructions, total_prep_minutes,
                     scheduled_pickup_at, preparation_start_at, idempotency_key)
  values ('CB' || upper(substr(encode(gen_random_bytes(5),'hex'),1,8)), p_student, p_outlet, p_slot, v_sub, v_fee, v_sub + v_fee,
          p_payment_method, 'PENDING', 'PLACED', p_instructions, v_prep, v_pickup,
          compute_prep_start(v_pickup, v_prep, o.preparation_capacity, o.slot_interval_minutes, s.reserved_prep_minutes),
          p_idempotency_key)
  returning * into ord;

  insert into order_items(order_id, menu_item_id, item_name_snapshot, unit_price_snapshot, quantity, preparation_minutes_snapshot, total_price)
  select ord.id, m.id, m.name, m.price, (e->>'quantity')::int, m.preparation_minutes, m.price * (e->>'quantity')::int
  from jsonb_array_elements(p_items) e join menu_items m on m.id = (e->>'menu_item_id')::uuid;

  update pickup_slots set reserved_orders = reserved_orders + 1, reserved_prep_minutes = reserved_prep_minutes + v_prep
  where id = p_slot;

  return ord;
end $$;

-- Release a slot (cancel/reject/expire). Idempotent per order via status check in caller.
create or replace function release_slot(p_order uuid) returns void language plpgsql security definer set search_path = public as $$
declare ord orders%rowtype;
begin
  select * into ord from orders where id = p_order;
  update pickup_slots set reserved_orders = greatest(reserved_orders - 1, 0),
         reserved_prep_minutes = greatest(reserved_prep_minutes - ord.total_prep_minutes, 0)
  where id = ord.pickup_slot_id;
end $$;

-- Status transitions: validated state machine, vendor/admin only. Students cancel via cancel_order().
create or replace function transition_order(p_order uuid, p_to order_status, p_reason text default null)
returns orders language plpgsql security definer set search_path = public as $$
declare ord orders%rowtype; ok boolean;
begin
  select * into ord from orders where id = p_order for update;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  if not (is_admin() or is_vendor_of(ord.outlet_id)) then raise exception 'FORBIDDEN'; end if;

  ok := (ord.order_status = 'PLACED'    and p_to in ('ACCEPTED','REJECTED'))
     or (ord.order_status = 'ACCEPTED'  and p_to = 'PREPARING')
     or (ord.order_status = 'PREPARING' and p_to = 'READY')
     or (ord.order_status = 'READY'     and p_to in ('UNCOLLECTED'));
  if not ok then raise exception 'INVALID_TRANSITION:% -> %', ord.order_status, p_to; end if;
  if p_to = 'REJECTED' and (p_reason is null or length(trim(p_reason)) = 0) then raise exception 'REASON_REQUIRED'; end if;

  update orders set order_status = p_to,
    accepted_at = case when p_to = 'ACCEPTED' then now() else accepted_at end,
    ready_at = case when p_to = 'READY' then now() else ready_at end,
    rejection_reason = case when p_to = 'REJECTED' then p_reason else rejection_reason end,
    payment_status = case when p_to = 'REJECTED' and payment_status = 'PAID' then 'REFUND_PENDING' else payment_status end
  where id = p_order returning * into ord;

  if p_to = 'REJECTED' then perform release_slot(p_order); end if;

  insert into notifications(user_id, title, message, type, order_id)
  values (ord.student_id,
    case p_to when 'ACCEPTED' then 'Order accepted' when 'PREPARING' then 'Preparation started'
              when 'READY' then 'Order ready for pickup' when 'REJECTED' then 'Order rejected'
              else 'Order update' end,
    case p_to when 'REJECTED' then 'Reason: ' || p_reason
              when 'READY' then 'Order ' || ord.order_number || ' is ready. Show your QR code.'
              else 'Order ' || ord.order_number || ' is now ' || p_to end,
    lower(p_to::text), ord.id);
  return ord;
end $$;

-- Student cancellation: allowed only while PLACED or ACCEPTED (before preparation begins),
-- and only if more than `cancellation_cutoff_minutes` before pickup.
create or replace function cancel_order(p_order uuid) returns orders language plpgsql security definer set search_path = public as $$
declare ord orders%rowtype; cutoff int := 15;
begin
  select * into ord from orders where id = p_order for update;
  if not found or ord.student_id <> auth.uid() then raise exception 'ORDER_NOT_FOUND'; end if;
  select coalesce(value::int, 15) into cutoff from platform_settings where key = 'cancellation_cutoff_minutes';
  if ord.order_status not in ('PLACED','ACCEPTED') then raise exception 'CANNOT_CANCEL_AFTER_PREPARATION'; end if;
  if ord.scheduled_pickup_at - now() < make_interval(mins => cutoff) then raise exception 'CANCELLATION_WINDOW_CLOSED'; end if;
  update orders set order_status = 'CANCELLED', cancelled_at = now(),
    payment_status = case when payment_status = 'PAID' then 'REFUND_PENDING' else payment_status end
  where id = p_order returning * into ord;
  perform release_slot(p_order);
  insert into notifications(user_id, title, message, type, order_id)
  values (ord.student_id, 'Order cancelled', 'Order ' || ord.order_number || ' was cancelled.', 'cancelled', ord.id);
  return ord;
end $$;

-- Vendor verifies a pickup QR. Server-side only: hash compare, outlet match, status, expiry, single use.
create or replace function verify_pickup(p_outlet uuid, p_token_hash text) returns orders
language plpgsql security definer set search_path = public as $$
declare t pickup_tokens%rowtype; ord orders%rowtype; grace int;
begin
  if not (is_admin() or is_vendor_of(p_outlet)) then raise exception 'FORBIDDEN'; end if;
  select * into t from pickup_tokens where token_hash = p_token_hash for update;
  if not found then raise exception 'INVALID_TOKEN'; end if;
  select * into ord from orders where id = t.order_id for update;
  if ord.outlet_id <> p_outlet then raise exception 'WRONG_OUTLET'; end if;
  if t.used_at is not null or ord.order_status = 'COLLECTED' then raise exception 'ALREADY_COLLECTED'; end if;
  if ord.order_status <> 'READY' then raise exception 'NOT_READY:%', ord.order_status; end if;
  select pickup_grace_minutes into grace from outlets where id = ord.outlet_id;
  if now() > ord.scheduled_pickup_at + make_interval(mins => grace) or now() > t.expires_at then raise exception 'PICKUP_EXPIRED'; end if;
  update pickup_tokens set used_at = now() where id = t.id;
  update orders set order_status = 'COLLECTED', collected_at = now(),
         payment_status = case when payment_method = 'PAY_AT_PICKUP' then 'PAID' else payment_status end
  where id = ord.id returning * into ord;
  return ord;
end $$;

-- Sweep: mark READY orders past grace as UNCOLLECTED (schedule via pg_cron or an edge function cron)
create or replace function expire_uncollected() returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  with u as (
    update orders o set order_status = 'UNCOLLECTED'
    from outlets ou
    where ou.id = o.outlet_id and o.order_status = 'READY'
      and now() > o.scheduled_pickup_at + make_interval(mins => ou.pickup_grace_minutes)
    returning o.id, o.student_id, o.order_number)
  select count(*) into n from u;
  return n;
end $$;

revoke execute on function create_order_atomic from public, anon, authenticated;
revoke execute on function release_slot from public, anon, authenticated;
revoke execute on function expire_uncollected from public, anon, authenticated;
