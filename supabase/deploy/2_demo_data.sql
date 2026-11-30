-- OPTIONAL demo outlets/settings (all marked [DEMO]). Skip for production; create real outlets in Admin -> Outlets.
-- DEMO SEED DATA. Not real campus data. Replace via the admin dashboard before launch.
insert into platform_settings(key, value, description) values
  ('allowed_email_domains', '', 'Comma-separated allowed college email domains. Empty = allow any (dev only).'),
  ('platform_fee_percent', '0', 'Platform fee as % of subtotal'),
  ('cancellation_cutoff_minutes', '15', 'Students cannot cancel within this many minutes of pickup'),
  ('refund_policy', 'Paid orders cancelled before preparation, or rejected by the vendor, are flagged REFUND_PENDING and refunded to the original payment method.', 'Shown to students')
on conflict (key) do nothing;

insert into outlets(name, description, location, image_url, banner_url, opening_time, closing_time, slot_interval_minutes, max_orders_per_slot, preparation_capacity, pickup_grace_minutes) values
 ('Night Canteen', '[DEMO] Late-night snacks and hot meals.', 'Hostel Block A', 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=800', 'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=1600', '18:00', '23:59', 15, 20, 90, 15),
 ('Slice of Life Cafe', '[DEMO] Pizzas, sandwiches and coffee.', 'Academic Block 2', 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=800', 'https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=1600', '09:00', '21:00', 15, 12, 60, 10),
 ('T Cafe', '[DEMO] Chai, snacks and quick bites.', 'Central Plaza', 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=800', 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1600', '07:30', '20:00', 10, 15, 45, 10)
on conflict (name) do nothing;

insert into menu_categories(outlet_id, name, sort_order)
select id, c, i from outlets, unnest(array['Mains','Snacks','Beverages']) with ordinality as t(c,i)
on conflict do nothing;

-- Item photos: Unsplash URLs; verify they resolve in your environment before launch.
insert into menu_items(outlet_id, category_id, name, description, price, image_url, preparation_minutes, is_vegetarian)
select o.id, c.id, v.name, v.descr, v.price, v.img, v.prep, true
from (values
 ('Night Canteen','Mains','Veg Burger','[DEMO] Crispy patty, cheese, house sauce',90,'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=600',15),
 ('Night Canteen','Mains','Hakka Noodles','[DEMO] Wok-tossed vegetable noodles',110,'https://images.unsplash.com/photo-1585032226651-759b368d7246?w=600',20),
 ('Night Canteen','Snacks','Grilled Sandwich','[DEMO] Toasted with veggies and cheese',70,'https://images.unsplash.com/photo-1528735602780-2552fd46c7af?w=600',10),
 ('Night Canteen','Beverages','Cold Coffee','[DEMO] Chilled and creamy',80,'https://images.unsplash.com/photo-1461023058943-07fcbe16d735?w=600',5),
 ('Slice of Life Cafe','Mains','Margherita Pizza','[DEMO] Tomato, mozzarella, basil',199,'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?w=600',18),
 ('Slice of Life Cafe','Snacks','Veg Club Sandwich','[DEMO] Triple-layer toasted',120,'https://images.unsplash.com/photo-1567234669003-dce7a7a88821?w=600',10),
 ('Slice of Life Cafe','Beverages','Cappuccino','[DEMO] Freshly pulled espresso',110,'https://images.unsplash.com/photo-1572442388796-11668a67e53d?w=600',6),
 ('T Cafe','Beverages','Masala Chai','[DEMO] Kadak ginger-cardamom tea',20,'https://images.unsplash.com/photo-1571934811356-5cc061b6821f?w=600',4),
 ('T Cafe','Snacks','Samosa (2 pcs)','[DEMO] With mint chutney',30,'https://images.unsplash.com/photo-1601050690597-df0568f70950?w=600',6),
 ('T Cafe','Snacks','Bun Maska','[DEMO] Buttered soft bun',35,'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600',3)
) as v(outlet, cat, name, descr, price, img, prep)
join outlets o on o.name = v.outlet
join menu_categories c on c.outlet_id = o.id and c.name = v.cat;

-- Create the first admin manually after signing up:
--   update profiles set role = 'admin' where email = 'you@college.edu';
-- Assign a vendor to an outlet from the admin dashboard (or insert into outlet_vendors).
