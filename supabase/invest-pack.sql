-- Invest pack: crypto trading + houses/cars investment with game money.
-- Run once in Supabase SQL Editor. Prices move by formula (same in client).
create table if not exists public.investments(
  player_id uuid not null, asset text not null,
  qty numeric not null default 0, avg_price numeric not null default 0,
  primary key(player_id,asset));
alter table public.investments enable row level security;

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
          when 'keke' then 13 else 0 end))))
$$;

create or replace function public.invest_buy(p_asset text,p_amount bigint)
returns jsonb language plpgsql security definer set search_path=public as $$
declare price numeric; bal bigint; q numeric;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  price := public.invest_price(p_asset);
  if price is null or price<=0 then raise exception 'Unknown asset.'; end if;
  if p_amount<10000 then raise exception 'Minimum buy na ₦10,000.'; end if;
  select balance into bal from public.profiles where id=auth.uid() for update;
  if bal is null or bal<p_amount then raise exception 'Balance no reach.'; end if;
  q := p_amount/price;
  update public.profiles set balance=balance-p_amount where id=auth.uid();
  insert into public.investments(player_id,asset,qty,avg_price)
  values(auth.uid(),p_asset,q,price)
  on conflict(player_id,asset) do update set
    avg_price=(investments.avg_price*investments.qty+price*q)/(investments.qty+q),
    qty=investments.qty+q;
  return jsonb_build_object('asset',p_asset,'price',price,'qty',q,
    'balance',bal-p_amount);
end $$;

create or replace function public.invest_sell(p_asset text,p_qty numeric)
returns jsonb language plpgsql security definer set search_path=public as $$
declare price numeric; held numeric; proceeds bigint;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  price := public.invest_price(p_asset);
  if price is null or price<=0 then raise exception 'Unknown asset.'; end if;
  select qty into held from public.investments
   where player_id=auth.uid() and asset=p_asset for update;
  if held is null or held<=0 then raise exception 'You no get this asset.'; end if;
  if p_qty<=0 or p_qty>held then p_qty:=held; end if;
  proceeds := floor(p_qty*price)::bigint;
  update public.investments set qty=qty-p_qty
   where player_id=auth.uid() and asset=p_asset;
  delete from public.investments
   where player_id=auth.uid() and asset=p_asset and qty<=0.00000001;
  update public.profiles
     set balance=balance+proceeds,total_received=total_received+proceeds
   where id=auth.uid();
  return jsonb_build_object('asset',p_asset,'price',price,'qty',p_qty,
    'proceeds',proceeds);
end $$;

create or replace function public.invest_portfolio()
returns jsonb language plpgsql security definer set search_path=public as $$
declare out jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'asset',asset,'qty',qty,'avg_price',avg_price,
    'price',public.invest_price(asset),
    'value',floor(qty*public.invest_price(asset))) order by asset),'[]'::jsonb)
  into out from public.investments where player_id=auth.uid() and qty>0;
  return out;
end $$;

grant execute on function public.invest_price(text) to authenticated;
grant execute on function public.invest_buy(text,bigint) to authenticated;
grant execute on function public.invest_sell(text,numeric) to authenticated;
grant execute on function public.invest_portfolio() to authenticated;
