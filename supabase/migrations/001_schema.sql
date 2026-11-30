-- CampusBite schema. All money columns are NUMERIC(10,2) (INR). No floats.
create extension if not exists "pgcrypto";

create type user_role as enum ('student', 'vendor', 'admin');
create type order_status as enum ('PLACED','ACCEPTED','PREPARING','READY','COLLECTED','REJECTED','CANCELLED','EXPIRED','UNCOLLECTED');
create type payment_status as enum ('PENDING','PAID','FAILED','REFUNDED','REFUND_PENDING');
create type payment_method as enum ('ONLINE','PAY_AT_PICKUP');

create table platform_settings (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  value text not null,
  description text,
  updated_at timestamptz not null default now()
);

create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (length(trim(full_name)) > 0),
  student_id text unique,
  email text not null unique,
  role user_role not null default 'student',
  avatar_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table outlets (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  location text not null,
  image_url text,
  banner_url text,
  opening_time time not null,
  closing_time time not null,
  operating_days int[] not null default '{0,1,2,3,4,5,6}',
  is_active boolean not null default true,
  is_temporarily_closed boolean not null default false,
  slot_interval_minutes int not null default 15 check (slot_interval_minutes between 5 and 120),
  max_orders_per_slot int not null default 20 check (max_orders_per_slot > 0),
  -- kitchen capacity: total preparation-minutes the kitchen can work in parallel per slot interval
  preparation_capacity int not null default 60 check (preparation_capacity > 0),
  pickup_grace_minutes int not null default 15 check (pickup_grace_minutes >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table outlet_vendors (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references outlets(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (outlet_id, user_id)
);
create index on outlet_vendors(user_id);

create table menu_categories (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references outlets(id) on delete cascade,
  name text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  unique (outlet_id, name)
);

create table menu_items (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references outlets(id) on delete cascade,
  category_id uuid references menu_categories(id) on delete set null,
  name text not null,
  description text,
  price numeric(10,2) not null check (price >= 0),
  image_url text,
  preparation_minutes int not null default 10 check (preparation_minutes between 1 and 240),
  is_available boolean not null default true,
  is_vegetarian boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on menu_items(outlet_id);

create table pickup_slots (
  id uuid primary key default gen_random_uuid(),
  outlet_id uuid not null references outlets(id) on delete cascade,
  date date not null,
  slot_start time not null,
  slot_end time not null,
  max_orders int not null check (max_orders > 0),
  reserved_orders int not null default 0 check (reserved_orders >= 0),
  -- workload (prep minutes) already committed to this slot
  reserved_prep_minutes int not null default 0 check (reserved_prep_minutes >= 0),
  status text not null default 'AVAILABLE',
  unique (outlet_id, date, slot_start),
  check (reserved_orders <= max_orders)
);
create index on pickup_slots(outlet_id, date);

create table orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  student_id uuid not null references profiles(id),
  outlet_id uuid not null references outlets(id),
  pickup_slot_id uuid not null references pickup_slots(id),
  subtotal numeric(10,2) not null check (subtotal >= 0),
  platform_fee numeric(10,2) not null default 0 check (platform_fee >= 0),
  total_amount numeric(10,2) not null check (total_amount >= 0),
  payment_method payment_method not null,
  payment_status payment_status not null default 'PENDING',
  order_status order_status not null default 'PLACED',
  special_instructions text,
  total_prep_minutes int not null default 0,
  scheduled_pickup_at timestamptz not null,
  preparation_start_at timestamptz,
  accepted_at timestamptz,
  ready_at timestamptz,
  collected_at timestamptz,
  cancelled_at timestamptz,
  rejection_reason text,
  idempotency_key text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, idempotency_key)
);
create index on orders(student_id, created_at desc);
create index on orders(outlet_id, scheduled_pickup_at);
create index on orders(order_status);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  menu_item_id uuid not null references menu_items(id),
  item_name_snapshot text not null,
  unit_price_snapshot numeric(10,2) not null,
  quantity int not null check (quantity > 0),
  preparation_minutes_snapshot int not null,
  total_price numeric(10,2) not null
);
create index on order_items(order_id);

create table payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  provider text not null,
  provider_order_id text unique,
  provider_payment_id text unique,
  amount numeric(10,2) not null,
  status payment_status not null default 'PENDING',
  is_mock boolean not null default false,
  verified_at timestamptz,
  created_at timestamptz not null default now()
);
create index on payments(order_id);

-- webhook idempotency: each provider event processed once
create table webhook_events (
  event_id text primary key,
  provider text not null,
  received_at timestamptz not null default now()
);

create table pickup_tokens (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references orders(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz
);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  message text not null,
  type text not null default 'info',
  order_id uuid references orders(id) on delete cascade,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index on notifications(user_id, created_at desc);

create table feedback (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references orders(id) on delete cascade,
  student_id uuid not null references profiles(id),
  outlet_id uuid not null references outlets(id),
  rating int not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);

-- updated_at trigger
create or replace function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger t_profiles_u before update on profiles for each row execute function set_updated_at();
create trigger t_outlets_u before update on outlets for each row execute function set_updated_at();
create trigger t_menu_items_u before update on menu_items for each row execute function set_updated_at();
create trigger t_orders_u before update on orders for each row execute function set_updated_at();

-- Create profile server-side on signup (role is ALWAYS student; never taken from client).
-- Enforces allowed email domains from platform_settings.
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare allowed text; dom text; ok boolean := false; d text;
begin
  select value into allowed from platform_settings where key = 'allowed_email_domains';
  dom := lower(split_part(new.email, '@', 2));
  if allowed is not null and length(trim(allowed)) > 0 then
    foreach d in array string_to_array(lower(allowed), ',') loop
      if trim(d) = dom then ok := true; end if;
    end loop;
    if not ok then raise exception 'Email domain % is not allowed', dom; end if;
  end if;
  insert into profiles (id, full_name, student_id, email, role)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)),
          nullif(new.raw_user_meta_data->>'student_id',''),
          new.email, 'student');
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();
