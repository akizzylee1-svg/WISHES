-- Luxury pack: more houses/cars + private jet + yacht.
-- Run once in Supabase SQL Editor. Needs invest-pack + own-pack first.
create or replace function public.invest_price(p_asset text)
returns numeric language sql stable as $$
  select round((case p_asset
    when 'BTC' then 150000000 when 'ETH' then 8000000
    when 'SOL' then 250000 when 'DOGE' then 350
    when 'AKIZZY' then 1000
    when 'lekki' then 80000000 when 'ikoyi' then 500000000
    when 'abuja' then 45000000 when 'village' then 8000000
    when 'corolla' then 12000000 when 'gwagon' then 180000000
    when 'range' then 150000000 when 'keke' then 3500000
    when 'banana' then 900000000 when 'eko' then 350000000
    when 'maitama' then 400000000 when 'rolls' then 600000000
    when 'lambo' then 450000000 when 'ferrari' then 500000000
    when 'cruiser' then 120000000 when 'jet' then 2500000000
    when 'yacht' then 1800000000
    else null end)::numeric *
  (1 + (case when p_asset in ('BTC','ETH','SOL','DOGE','AKIZZY')
             then 0.25 else 0.06 end) *
   sin(extract(epoch from now()) /
       (case when p_asset in ('BTC','ETH','SOL','DOGE','AKIZZY')
             then 3600 else 86400 end) +
       (case p_asset when 'BTC' then 1 when 'ETH' then 2 when 'SOL' then 3
          when 'DOGE' then 4 when 'AKIZZY' then 5 when 'lekki' then 6
          when 'ikoyi' then 7 when 'abuja' then 8 when 'village' then 9
          when 'corolla' then 10 when 'gwagon' then 11 when 'range' then 12
          when 'keke' then 13 when 'banana' then 14 when 'eko' then 15
          when 'maitama' then 16 when 'rolls' then 17 when 'lambo' then 18
          when 'ferrari' then 19 when 'cruiser' then 20 when 'jet' then 21
          when 'yacht' then 22 else 0 end))))
$$;

create or replace function public.own_buy(p_asset text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare price numeric; bal bigint;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_asset not in ('lekki','ikoyi','abuja','village',
                     'corolla','gwagon','range','keke',
                     'banana','eko','maitama','rolls','lambo',
                     'ferrari','cruiser','jet','yacht')
    then raise exception 'Unknown property.'; end if;
  price := public.invest_price(p_asset);
  select balance into bal from public.profiles where id=auth.uid() for update;
  if bal is null or bal<price then raise exception 'Balance no reach.'; end if;
  update public.profiles set balance=balance-price::bigint where id=auth.uid();
  insert into public.investments(player_id,asset,qty,avg_price)
  values(auth.uid(),p_asset,1,price)
  on conflict(player_id,asset) do update set qty=investments.qty+1;
  return jsonb_build_object('asset',p_asset,'price',price,'balance',bal-price::bigint);
end $$;
grant execute on function public.own_buy(text) to authenticated;
