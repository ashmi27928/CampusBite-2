-- 1) Popular items for the student dashboard. Students cannot read other people's order_items (RLS), so this
--    SECURITY DEFINER function returns ONLY item/outlet info plus an aggregate count - no student data.
create or replace function popular_items(p_limit int default 8)
returns table (menu_item_id uuid, name text, price numeric, image_url text, is_available boolean,
               outlet_id uuid, outlet_name text, qty bigint)
language sql stable security definer set search_path = public as $$
  select mi.id, mi.name, mi.price, mi.image_url, mi.is_available, ou.id, ou.name, sum(oi.quantity)::bigint as qty
  from order_items oi
  join orders o on o.id = oi.order_id
  join menu_items mi on mi.id = oi.menu_item_id
  join outlets ou on ou.id = o.outlet_id
  where o.created_at > now() - interval '30 days'
    and o.order_status not in ('REJECTED','CANCELLED')
    and ou.is_active and mi.is_available
  group by mi.id, ou.id
  order by qty desc, mi.name
  limit least(greatest(p_limit, 1), 20);
$$;
grant execute on function popular_items(int) to anon, authenticated;

-- 2) "Pickup deadline approaching" notification: once per order, 10 minutes before pickup.
create unique index if not exists notif_pickup_reminder_once on notifications(order_id) where type = 'pickup_reminder';
create or replace function notify_upcoming_pickups() returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  insert into notifications(user_id, title, message, type, order_id)
  select o.student_id, 'Pickup coming up',
         'Order ' || o.order_number || ' is due for pickup at ' || to_char(o.scheduled_pickup_at at time zone 'Asia/Kolkata', 'HH12:MI AM') || '.',
         'pickup_reminder', o.id
  from orders o
  where o.order_status in ('ACCEPTED','PREPARING','READY')
    and o.scheduled_pickup_at between now() and now() + interval '10 minutes'
  on conflict (order_id) where type = 'pickup_reminder' do nothing;
  get diagnostics n = row_count;
  return n;
end $$;
revoke execute on function notify_upcoming_pickups from public, anon, authenticated;

-- 3) Schedule both sweepers every minute with pg_cron (available on Supabase; enable under Database > Extensions).
--    If pg_cron is unavailable this block is skipped; call the functions from a Supabase scheduled Edge Function instead.
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('campusbite-pickup-reminders', '* * * * *', 'select notify_upcoming_pickups()');
  perform cron.schedule('campusbite-expire-uncollected', '* * * * *', 'select expire_uncollected()');
exception when others then
  raise notice 'pg_cron not enabled; schedule notify_upcoming_pickups() and expire_uncollected() another way (%).', sqlerrm;
end $$;
