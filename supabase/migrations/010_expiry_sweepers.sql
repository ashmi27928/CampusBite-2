-- 1) Missed pickups: expire_uncollected now notifies the student (it collected the rows but never did).
--    Payment is left as-is: the food was prepared, so no automatic refund; admin can still refund manually.
create or replace function expire_uncollected() returns integer language plpgsql security definer set search_path = public as $$
declare n int;
begin
  with u as (
    update orders o set order_status = 'UNCOLLECTED'
    from outlets ou
    where ou.id = o.outlet_id and o.order_status = 'READY'
      and now() > o.scheduled_pickup_at + make_interval(mins => ou.pickup_grace_minutes)
    returning o.id, o.student_id, o.order_number),
  ins as (
    insert into notifications(user_id, title, message, type, order_id)
    select student_id, 'Pickup missed', 'Order ' || order_number || ' was not collected in time.', 'uncollected', id from u
    returning 1)
  select count(*) into n from u;
  return n;
end $$;

-- 2) Abandoned online payments: an ONLINE order still unpaid after 15 minutes is EXPIRED and its slot seat is released,
--    so students who open checkout and walk away cannot block capacity. Pay-at-pickup orders are never touched.
create or replace function expire_abandoned_payments(p_minutes int default 15) returns integer
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in
    select id from orders
    where payment_method = 'ONLINE' and payment_status = 'PENDING' and order_status = 'PLACED'
      and created_at < now() - make_interval(mins => p_minutes)
    for update skip locked
  loop
    update orders set order_status = 'EXPIRED', payment_status = 'FAILED' where id = r.id and order_status = 'PLACED' and payment_status = 'PENDING';
    if found then
      perform release_slot(r.id);
      insert into notifications(user_id, title, message, type, order_id)
      select student_id, 'Order expired', 'Order ' || order_number || ' expired because payment was not completed.', 'expired', id from orders where id = r.id;
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;
revoke all on function expire_abandoned_payments(int) from public, anon, authenticated;

-- 3) A payment that lands AFTER the order expired/was cancelled/rejected must never look like a normal paid order:
--    flag it REFUND_PENDING so an admin refunds it. Enforced in the DB so verify-payment and the webhook both get it.
create or replace function guard_late_payment() returns trigger language plpgsql as $$
begin
  if new.payment_status = 'PAID' and old.payment_status in ('PENDING','FAILED')
     and new.order_status in ('EXPIRED','CANCELLED','REJECTED') then
    new.payment_status := 'REFUND_PENDING';
  end if;
  return new;
end $$;
drop trigger if exists orders_guard_late_payment on orders;
create trigger orders_guard_late_payment before update on orders for each row execute function guard_late_payment();

do $$ begin
  create extension if not exists pg_cron;
  perform cron.schedule('campusbite-expire-abandoned', '* * * * *', 'select expire_abandoned_payments()');
exception when others then
  raise notice 'pg_cron not enabled; schedule expire_abandoned_payments() another way (%).', sqlerrm;
end $$;
