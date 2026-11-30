alter table platform_settings enable row level security;
alter table profiles enable row level security;
alter table outlets enable row level security;
alter table outlet_vendors enable row level security;
alter table menu_categories enable row level security;
alter table menu_items enable row level security;
alter table pickup_slots enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table payments enable row level security;
alter table webhook_events enable row level security;
alter table pickup_tokens enable row level security;
alter table notifications enable row level security;
alter table feedback enable row level security;

-- platform_settings: readable by all (domain list, fee), writable by admin
create policy ps_read on platform_settings for select using (true);
create policy ps_admin on platform_settings for all using (is_admin()) with check (is_admin());

-- profiles: self read; vendors read students of their orders (via join policy below); admin all.
create policy pr_self on profiles for select using (id = auth.uid());
create policy pr_admin on profiles for all using (is_admin()) with check (is_admin());
create policy pr_vendor_sees_customers on profiles for select using (
  exists (select 1 from orders o where o.student_id = profiles.id and is_vendor_of(o.outlet_id)));
-- self update limited to name/avatar: role & is_active protected by trigger
create policy pr_self_update on profiles for update using (id = auth.uid()) with check (id = auth.uid());
create or replace function protect_profile_fields() returns trigger language plpgsql as $$
begin
  if not is_admin() and (new.role <> old.role or new.is_active <> old.is_active or new.email <> old.email) then
    raise exception 'FORBIDDEN_FIELD_CHANGE';
  end if;
  return new;
end $$;
create trigger t_protect_profile before update on profiles for each row execute function protect_profile_fields();

-- outlets: public read of active; vendor updates own settings; admin all
create policy ou_read on outlets for select using (is_active or is_admin() or is_vendor_of(id));
create policy ou_vendor_update on outlets for update using (is_vendor_of(id)) with check (is_vendor_of(id));
create policy ou_admin on outlets for all using (is_admin()) with check (is_admin());
-- vendors may not (de)activate outlets
create or replace function protect_outlet_fields() returns trigger language plpgsql as $$
begin
  if not is_admin() and (new.is_active <> old.is_active or new.name <> old.name) then
    raise exception 'FORBIDDEN_FIELD_CHANGE';
  end if;
  return new;
end $$;
create trigger t_protect_outlet before update on outlets for each row execute function protect_outlet_fields();

create policy ov_self on outlet_vendors for select using (user_id = auth.uid() or is_admin());
create policy ov_admin on outlet_vendors for all using (is_admin()) with check (is_admin());

create policy mc_read on menu_categories for select using (true);
create policy mc_vendor on menu_categories for all using (is_vendor_of(outlet_id) or is_admin())
  with check (is_vendor_of(outlet_id) or is_admin());

create policy mi_read on menu_items for select using (true);
create policy mi_vendor on menu_items for all using (is_vendor_of(outlet_id) or is_admin())
  with check (is_vendor_of(outlet_id) or is_admin());

-- slots: public read; writes only via security-definer functions
create policy ps_slots_read on pickup_slots for select using (true);
create policy ps_slots_vendor_update on pickup_slots for update using (is_vendor_of(outlet_id) or is_admin())
  with check (is_vendor_of(outlet_id) or is_admin());

-- orders: student sees own; vendor sees own outlet; admin all. NO direct client writes
-- (creation via edge function; transitions via transition_order/cancel_order RPCs).
create policy or_student on orders for select using (student_id = auth.uid());
create policy or_vendor on orders for select using (is_vendor_of(outlet_id));
create policy or_admin on orders for select using (is_admin());

create policy oi_read on order_items for select using (
  exists (select 1 from orders o where o.id = order_id
          and (o.student_id = auth.uid() or is_vendor_of(o.outlet_id) or is_admin())));

create policy pay_read on payments for select using (
  exists (select 1 from orders o where o.id = order_id and (o.student_id = auth.uid() or is_admin())));
-- webhook_events, pickup_tokens: no policies => service role only

create policy no_self on notifications for select using (user_id = auth.uid());
create policy no_upd on notifications for update using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy fb_student_ins on feedback for insert with check (
  student_id = auth.uid() and exists (select 1 from orders o where o.id = order_id and o.student_id = auth.uid() and o.order_status = 'COLLECTED'));
create policy fb_read on feedback for select using (student_id = auth.uid() or is_vendor_of(outlet_id) or is_admin());

-- Realtime
alter publication supabase_realtime add table orders, notifications, pickup_slots;

-- Storage buckets for menu/outlet images (public read; vendor/admin write)
insert into storage.buckets (id, name, public) values ('menu-images','menu-images',true), ('outlet-images','outlet-images',true)
on conflict do nothing;
create policy "public read images" on storage.objects for select using (bucket_id in ('menu-images','outlet-images'));
create policy "vendor/admin upload images" on storage.objects for insert to authenticated
  with check (bucket_id in ('menu-images','outlet-images') and (is_admin() or exists (select 1 from outlet_vendors where user_id = auth.uid())));
