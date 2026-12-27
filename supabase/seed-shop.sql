-- Santa's Vault v2 shop seed. Run in the Supabase SQL Editor of the v2 project.
-- Safe to re-run: existing rows are updated, nothing is deleted.

insert into public.gift_catalog (id, name, icon, price, kind) values
  -- Nice
  ('chin-chin',      'Chin-chin tin',      '🍪',    10000, 'nice'),
  ('ankara',         'Ankara outfit',      '👗',    50000, 'nice'),
  ('jollof-hamper',  'Jollof rice hamper', '🍚',   100000, 'nice'),
  ('turkey',         'Christmas turkey',   '🦃',   150000, 'nice'),
  ('tecno-phone',    'Tecno phone',        '📱',   250000, 'nice'),
  ('gaming-console', 'Gaming console',     '🎮',   500000, 'nice'),
  ('luxury-watch',   'Luxury watch',       '⌚',  1500000, 'nice'),
  ('diamond-ring',   'Diamond ring',       '💍',  5000000, 'nice'),
  ('toyota-camry',   'Toyota Camry',       '🚗',  8500000, 'nice'),
  -- Prank (recipient gets no money)
  ('empty-box',      'Empty box',          '📦',    20000, 'prank'),
  ('fake-alert',     'Fake credit alert',  '📲',    50000, 'prank'),
  ('coal-lump',      'Lump of coal',       '🪨',    30000, 'prank'),
  ('sachet-water',   'Sachet water',       '💧',    10000, 'prank'),
  -- Naughty list
  ('naughty-tag',    'Naughty list tag',   '📜',    40000, 'naughty'),
  ('side-eye',       'Side-eye',           '👀',    25000, 'naughty'),
  ('last-warning',   'Last warning',       '⚠️',    60000, 'naughty'),
  -- Mystery
  ('mystery-box',    'Mystery box',        '🎁',   200000, 'mystery'),
  ('golden-mystery', 'Golden mystery box', '🌟',  1000000, 'mystery')
on conflict (id) do update set
  name = excluded.name,
  icon = excluded.icon,
  price = excluded.price,
  kind = excluded.kind;

-- Game settings (values match the app's built-in defaults).
-- Handles settings.value being either text or jsonb.
do $$
declare
  vtype text;
begin
  select data_type into vtype
  from information_schema.columns
  where table_schema = 'public' and table_name = 'settings' and column_name = 'value';

  if vtype = 'jsonb' then
    insert into public.settings (key, value) values
      ('owambe_goal', '20000000'::jsonb),
      ('jollof_cost', '500000'::jsonb),
      ('bid_step', '250000'::jsonb),
      ('wheel_cooldown_seconds', '600'::jsonb),
      ('coal_end', '"2027-01-01T00:00:00+01:00"'::jsonb)
    on conflict (key) do update set value = excluded.value;
  else
    insert into public.settings (key, value) values
      ('owambe_goal', '20000000'),
      ('jollof_cost', '500000'),
      ('bid_step', '250000'),
      ('wheel_cooldown_seconds', '600'),
      ('coal_end', '2027-01-01T00:00:00+01:00')
    on conflict (key) do update set value = excluded.value;
  end if;
end $$;

-- Verify
select kind, count(*) as items from public.gift_catalog group by kind order by kind;
select * from public.settings order by key;
