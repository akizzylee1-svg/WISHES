-- New Year Vault: New Year shop items (Christmas gifts stay untouched).
-- Run once in the Supabase SQL Editor of the v2 project. Safe to re-run.

insert into public.gift_catalog (id, name, icon, price, kind) values
  -- Nice: New Year collection
  ('resolution-journal', '2027 resolution journal', '📓',    80000, 'nice'),
  ('crossover-ticket',   'Crossover night ticket',  '🎟️',   100000, 'nice'),
  ('fireworks-pack',     'Fireworks pack',          '🎆',   150000, 'nice'),
  ('lucky-charm-2027',   'Lucky charm 2027',        '🍀',   202700, 'nice'),
  ('detty-kit',          'Detty December kit',      '🕶️',   250000, 'nice'),
  ('champagne-pop',      'Champagne pop',           '🍾',   300000, 'nice'),
  ('aso-ebi',            'New Year aso-ebi',        '👘',   400000, 'nice'),
  ('soft-life-hamper',   'Soft life hamper',        '🧺',   750000, 'nice'),
  ('gold-chain-2027',    '2027 gold chain',         '⛓️',  1500000, 'nice'),
  ('first-class-2027',   'First class ticket 2027', '✈️',  3000000, 'nice'),
  -- Prank
  ('party-popper',       'Party popper (empty)',    '🎉',    30000, 'prank'),
  ('hangover-cure',      'Hangover cure (water)',   '🥤',    20000, 'prank'),
  -- Naughty list
  ('broken-resolution',  'Broken resolution cert',  '💔',    50000, 'naughty'),
  -- Mystery
  ('midnight-mystery',   'Midnight mystery box',    '🌙',   500000, 'mystery')
on conflict (id) do update set
  name = excluded.name,
  icon = excluded.icon,
  price = excluded.price,
  kind = excluded.kind;

select kind, count(*) as items from public.gift_catalog group by kind order by kind;
