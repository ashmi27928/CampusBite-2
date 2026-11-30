-- BUG FIXES in create_order_atomic:
--  1) concurrent duplicate submits with the same idempotency key raised a raw unique-key error; now the loser returns the winner's order.
--  2) order numbers used pgcrypto's gen_random_bytes, which is NOT on this function's search_path on Supabase (pgcrypto lives in
--     the `extensions` schema there). Use core gen_random_uuid() instead.
CREATE OR REPLACE FUNCTION public.create_order_atomic(p_student uuid, p_outlet uuid, p_slot uuid, p_items jsonb, p_payment_method payment_method, p_instructions text, p_idempotency_key text)
 RETURNS orders
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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

  -- re-check idempotency now that we hold the slot lock: a concurrent duplicate submit that passed the early
  -- check above has been serialised behind the winner and must get the winner's order, not a unique-key error.
  if p_idempotency_key is not null then
    select * into ord from orders where student_id = p_student and idempotency_key = p_idempotency_key;
    if found then return ord; end if;
  end if;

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
  values ('CB' || upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)), p_student, p_outlet, p_slot, v_sub, v_fee, v_sub + v_fee,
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
end $function$;
