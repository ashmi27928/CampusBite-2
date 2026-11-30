-- BUG FIX: ensure_slots looped forever for outlets whose last slot reaches midnight
-- (e.g. closing 23:59 with 15-min slots: 23:45 + 15min wraps to 00:00, which is still "before" closing).
-- `time + interval` wraps at 24h, so the loop condition never became false. Use integer minutes instead.
create or replace function ensure_slots(p_outlet uuid, p_date date) returns void
language plpgsql security definer set search_path = public as $$
declare
  o outlets%rowtype;
  s int; e int; step int;
begin
  select * into o from outlets where id = p_outlet and is_active;
  if not found then return; end if;
  if not (extract(dow from p_date)::int = any(o.operating_days)) then return; end if;
  step := o.slot_interval_minutes;
  if step is null or step < 1 then return; end if;
  s := extract(hour from o.opening_time)::int * 60 + extract(minute from o.opening_time)::int;
  e := extract(hour from o.closing_time)::int * 60 + extract(minute from o.closing_time)::int;
  while s + step <= e loop
    insert into pickup_slots(outlet_id, date, slot_start, slot_end, max_orders)
    values (p_outlet, p_date, make_time(s / 60, s % 60, 0), make_time((s + step) / 60 % 24, (s + step) % 60, 0), o.max_orders_per_slot)
    on conflict (outlet_id, date, slot_start) do nothing;
    s := s + step;
  end loop;
end $$;
