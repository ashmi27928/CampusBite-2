-- When a vendor/admin changes slot-related outlet settings, future slots must follow immediately.
--  * future slots with NO bookings are removed (ensure_slots regenerates them with the new interval/hours on next view)
--  * future slots WITH bookings are kept (never break an existing booking) but their capacity follows the new
--    max_orders_per_slot, never dropping below what is already reserved.
create or replace function sync_slots_on_outlet_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.slot_interval_minutes, new.max_orders_per_slot, new.opening_time, new.closing_time, new.operating_days)
     is distinct from (old.slot_interval_minutes, old.max_orders_per_slot, old.opening_time, old.closing_time, old.operating_days) then
    delete from pickup_slots
     where outlet_id = new.id and reserved_orders = 0
       and ((date + slot_start) at time zone 'Asia/Kolkata') > now();
    update pickup_slots set max_orders = greatest(new.max_orders_per_slot, reserved_orders)
     where outlet_id = new.id and reserved_orders > 0
       and ((date + slot_start) at time zone 'Asia/Kolkata') > now();
  end if;
  return new;
end $$;

drop trigger if exists t_sync_slots on outlets;
create trigger t_sync_slots after update on outlets for each row execute function sync_slots_on_outlet_change();
