create extension if not exists pgcrypto;

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  category text not null,
  price numeric(10, 2) not null check (price >= 0),
  image_url text not null,
  stock integer not null default 0 check (stock >= 0),
  is_featured boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  shipping_address text not null,
  total_amount numeric(10, 2) not null check (total_amount >= 0),
  status text not null default 'pending' check (status in ('pending', 'processing', 'shipped', 'complete', 'cancelled')),
  created_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id),
  product_name text not null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(10, 2) not null check (unit_price >= 0)
);

alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;

drop policy if exists "Anyone can view active products" on public.products;
create policy "Anyone can view active products"
  on public.products for select
  using (is_active = true);

revoke all on public.orders, public.order_items from anon, authenticated;
revoke insert, update, delete on public.products from anon, authenticated;

drop function if exists public.place_order(uuid, jsonb, text);
drop function if exists public.place_order(jsonb, text);

create function public.place_order(
  p_items jsonb,
  p_shipping_address text
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  item_record record;
  product_record public.products%rowtype;
  new_order public.orders%rowtype;
  current_user_id uuid := auth.uid();
  calculated_total numeric(10, 2) := 0;
begin
  if current_user_id is null then
    raise exception 'A signed-in user is required';
  end if;
  if p_shipping_address is null or length(trim(p_shipping_address)) = 0 or length(p_shipping_address) > 500 then
    raise exception 'A valid shipping address is required';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'At least one order item is required';
  end if;
  if jsonb_array_length(p_items) > 30 then
    raise exception 'An order cannot contain more than 30 line items';
  end if;

  for item_record in
    select (item.value->>'product_id')::uuid as product_id,
           sum((item.value->>'quantity')::integer)::integer as quantity
      from jsonb_array_elements(p_items) as item(value)
     group by (item.value->>'product_id')::uuid
     order by (item.value->>'product_id')::uuid
  loop
    if item_record.quantity < 1 or item_record.quantity > 99 then
      raise exception 'Order quantities must be between 1 and 99';
    end if;
    select * into product_record
      from public.products
     where id = item_record.product_id and is_active = true
     for update;
    if not found then
      raise exception 'Product not available';
    end if;
    if product_record.stock < item_record.quantity then
      raise exception 'Insufficient stock';
    end if;
    calculated_total := calculated_total + (product_record.price * item_record.quantity);
  end loop;

  insert into public.orders (user_id, shipping_address, total_amount)
  values (current_user_id, trim(p_shipping_address), calculated_total)
  returning * into new_order;

  for item_record in
    select (item.value->>'product_id')::uuid as product_id,
           sum((item.value->>'quantity')::integer)::integer as quantity
      from jsonb_array_elements(p_items) as item(value)
     group by (item.value->>'product_id')::uuid
  loop
    select * into product_record
      from public.products
     where id = item_record.product_id;
    update public.products
       set stock = stock - item_record.quantity
     where id = item_record.product_id;
    insert into public.order_items (order_id, product_id, product_name, quantity, unit_price)
    values (new_order.id, product_record.id, product_record.name, item_record.quantity, product_record.price);
  end loop;

  return jsonb_build_object(
    'id', new_order.id,
    'total_amount', new_order.total_amount,
    'status', new_order.status
  );
end;
$$;

revoke all on function public.place_order(jsonb, text) from public, anon;
grant execute on function public.place_order(jsonb, text) to authenticated;

insert into public.products (id, name, description, category, price, image_url, stock, is_featured)
values
  ('e901d5a2-f5bc-4dcf-a9fb-2f73914e0001', 'The Sunday Set', 'An easy-fit linen blend set for slow mornings and long lunches.', 'Women', 89.00, 'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=900&q=85', 18, true),
  ('e901d5a2-f5bc-4dcf-a9fb-2f73914e0002', 'Everyday Trench', 'A light, structured layer with clean lines and a relaxed drape.', 'Women', 128.00, 'https://images.unsplash.com/photo-1539109136881-3be0616acf4b?auto=format&fit=crop&w=900&q=85', 9, true),
  ('e901d5a2-f5bc-4dcf-a9fb-2f73914e0003', 'Soft Knit Polo', 'A breathable cotton knit with a little texture and an easy shape.', 'Men', 74.00, 'https://images.unsplash.com/photo-1618354691373-d851c5c3a990?auto=format&fit=crop&w=900&q=85', 25, false),
  ('e901d5a2-f5bc-4dcf-a9fb-2f73914e0004', 'City Day Bag', 'A roomy everyday carryall with sturdy straps and thoughtful pockets.', 'Accessories', 64.00, 'https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=900&q=85', 31, false),
  ('e901d5a2-f5bc-4dcf-a9fb-2f73914e0005', 'The Weekend Shirt', 'Soft cotton poplin, an oversized fit, and a just-right dropped shoulder.', 'Women', 58.00, 'https://images.unsplash.com/photo-1485230895905-ec40ba36b9bc?auto=format&fit=crop&w=900&q=85', 40, true),
  ('e901d5a2-f5bc-4dcf-a9fb-2f73914e0006', 'Relaxed Straight Jean', 'A classic high-rise fit in soft-washed denim made for every day.', 'Women', 96.00, 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?auto=format&fit=crop&w=900&q=85', 14, false),
  ('e901d5a2-f5bc-4dcf-a9fb-2f73914e0007', 'Linen Camp Collar', 'A breathable, easy-wearing shirt with a clean camp collar.', 'Men', 68.00, 'https://images.unsplash.com/photo-1598033129183-c4f50c736f10?auto=format&fit=crop&w=900&q=85', 22, false),
  ('e901d5a2-f5bc-4dcf-a9fb-2f73914e0008', 'Mini Shoulder Bag', 'A small, versatile shape with enough space for your everyday essentials.', 'Accessories', 52.00, 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=900&q=85', 35, true),
  ('e901d5a2-f5bc-4dcf-a9fb-2f73914e0009', 'Weekend Midi Dress', 'A flattering midi silhouette that feels as good as it looks.', 'Women', 112.00, 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=900&q=85', 11, false)
on conflict (id) do update set
  name = excluded.name,
  description = excluded.description,
  category = excluded.category,
  price = excluded.price,
  image_url = excluded.image_url,
  is_featured = excluded.is_featured,
  is_active = true;
