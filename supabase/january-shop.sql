insert into public.gift_catalog (id, name, icon, price, kind) values
  ('glasses-2027', '2027 glasses', '🕶️', 202700, 'nice')
on conflict (id) do update set name=excluded.name, icon=excluded.icon, price=excluded.price, kind=excluded.kind;
