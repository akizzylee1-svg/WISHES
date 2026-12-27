-- New Year Vault: Resolution board + wager.
-- Run once in the Supabase SQL Editor of the v2 project. Safe to re-run.
-- Players post a 2027 resolution; others wager chop money on whether
-- they keep it. Owner marks kept/broken; winners split the pot
-- proportionally. If nobody backed the winning side, everyone is refunded.

create table if not exists public.resolutions (
  id bigint generated always as identity primary key,
  player_id uuid not null references public.profiles(id) on delete cascade,
  text text not null check (char_length(text) between 3 and 140),
  status text not null default 'open' check (status in ('open','kept','broken')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
alter table public.resolutions enable row level security;

create table if not exists public.resolution_wagers (
  id bigint generated always as identity primary key,
  resolution_id bigint not null references public.resolutions(id) on delete cascade,
  backer_id uuid not null references public.profiles(id) on delete cascade,
  side boolean not null, -- true = will keep it, false = will break it
  amount bigint not null check (amount > 0),
  created_at timestamptz not null default now(),
  unique (resolution_id, backer_id)
);
alter table public.resolution_wagers enable row level security;
-- No client policies: only the functions below touch these tables.

create or replace function public.post_resolution(p_text text)
returns bigint language plpgsql security definer set search_path = public as $$
declare rid bigint;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_text is null or char_length(trim(p_text)) < 3 then raise exception 'Write your resolution first.'; end if;
  if (select count(*) from public.resolutions where player_id = auth.uid() and status = 'open') >= 3 then
    raise exception 'Max 3 open resolutions. Resolve one first.';
  end if;
  insert into public.resolutions (player_id, text) values (auth.uid(), left(trim(p_text), 140))
  returning id into rid;
  return rid;
end; $$;

create or replace function public.wager_resolution(p_id bigint, p_side boolean, p_amount bigint)
returns void language plpgsql security definer set search_path = public as $$
declare r public.resolutions%rowtype; bal bigint;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter a valid amount.'; end if;
  if p_amount > 2000000 then raise exception 'Max wager na ₦2,000,000.'; end if;
  select * into r from public.resolutions where id = p_id for update;
  if not found then raise exception 'Resolution not found.'; end if;
  if r.status <> 'open' then raise exception 'This resolution don already resolve.'; end if;
  if r.player_id = auth.uid() then raise exception 'You no fit wager on your own resolution.'; end if;
  if exists (select 1 from public.resolution_wagers where resolution_id = p_id and backer_id = auth.uid()) then
    raise exception 'You don already wager on this one.';
  end if;
  select balance into bal from public.profiles where id = auth.uid() for update;
  if bal < p_amount then raise exception 'Balance no reach.'; end if;
  update public.profiles set balance = balance - p_amount where id = auth.uid();
  insert into public.resolution_wagers (resolution_id, backer_id, side, amount)
  values (p_id, auth.uid(), p_side, p_amount);
end; $$;

create or replace function public.resolve_resolution(p_id bigint, p_kept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare r public.resolutions%rowtype; pot bigint; win_total bigint; w record; payout bigint;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select * into r from public.resolutions where id = p_id for update;
  if not found then raise exception 'Resolution not found.'; end if;
  if r.player_id <> auth.uid() then raise exception 'Na only owner fit resolve am.'; end if;
  if r.status <> 'open' then raise exception 'This resolution don already resolve.'; end if;
  update public.resolutions
     set status = case when p_kept then 'kept' else 'broken' end, resolved_at = now()
   where id = p_id;
  select coalesce(sum(amount),0) into pot from public.resolution_wagers where resolution_id = p_id;
  select coalesce(sum(amount),0) into win_total from public.resolution_wagers
   where resolution_id = p_id and side = p_kept;
  if pot = 0 then return; end if;
  if win_total = 0 then
    -- Nobody backed the winning side: refund everybody.
    for w in select * from public.resolution_wagers where resolution_id = p_id loop
      update public.profiles set balance = balance + w.amount where id = w.backer_id;
    end loop;
  else
    for w in select * from public.resolution_wagers where resolution_id = p_id and side = p_kept loop
      payout := floor(pot::numeric * w.amount / win_total)::bigint;
      update public.profiles set balance = balance + payout where id = w.backer_id;
    end loop;
  end if;
end; $$;

create or replace function public.list_resolutions()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  return coalesce((
    select jsonb_agg(row_to_json(t)) from (
      select r.id, p.username, r.text, r.status, r.created_at,
             (r.player_id = auth.uid()) as mine,
             coalesce((select sum(amount) from public.resolution_wagers w
                        where w.resolution_id = r.id and w.side), 0) as yes_pot,
             coalesce((select sum(amount) from public.resolution_wagers w
                        where w.resolution_id = r.id and not w.side), 0) as no_pot,
             (select jsonb_build_object('side', w.side, 'amount', w.amount)
                from public.resolution_wagers w
               where w.resolution_id = r.id and w.backer_id = auth.uid()) as my_wager
      from public.resolutions r
      join public.profiles p on p.id = r.player_id
      order by (r.status = 'open') desc, r.created_at desc
      limit 40
    ) t
  ), '[]'::jsonb);
end; $$;

revoke all on function public.post_resolution(text) from public, anon;
revoke all on function public.wager_resolution(bigint, boolean, bigint) from public, anon;
revoke all on function public.resolve_resolution(bigint, boolean) from public, anon;
revoke all on function public.list_resolutions() from public, anon;
grant execute on function public.post_resolution(text) to authenticated;
grant execute on function public.wager_resolution(bigint, boolean, bigint) to authenticated;
grant execute on function public.resolve_resolution(bigint, boolean) to authenticated;
grant execute on function public.list_resolutions() to authenticated;
