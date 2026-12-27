-- New Year Vault: Crossover Night live event.
-- Run once in the Supabase SQL Editor of the v2 project. Safe to re-run.
-- RSVP list, shout wall, and "first to claim money rain" board
-- (reads the existing new_year_claims table from new-year.sql).

create table if not exists public.crossover_rsvps (
  player_id uuid primary key references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.crossover_rsvps enable row level security;

create table if not exists public.crossover_shouts (
  id bigint generated always as identity primary key,
  player_id uuid not null references public.profiles(id) on delete cascade,
  msg text not null check (char_length(msg) between 1 and 120),
  created_at timestamptz not null default now()
);
alter table public.crossover_shouts enable row level security;
-- No client policies: only the functions below touch these tables.

create or replace function public.rsvp_crossover()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  insert into public.crossover_rsvps (player_id) values (auth.uid())
  on conflict (player_id) do nothing;
end; $$;

create or replace function public.crossover_stats()
returns jsonb language plpgsql security definer set search_path = public as $$
declare n int; mine boolean;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select count(*) into n from public.crossover_rsvps;
  select exists(select 1 from public.crossover_rsvps where player_id = auth.uid()) into mine;
  return jsonb_build_object('rsvps', n, 'me_rsvp', mine);
end; $$;

create or replace function public.post_shout(p_msg text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_msg is null or char_length(trim(p_msg)) < 1 then raise exception 'Type something first.'; end if;
  -- Max 1 shout per 10 seconds per player.
  if exists (select 1 from public.crossover_shouts
             where player_id = auth.uid() and created_at > now() - interval '10 seconds') then
    raise exception 'Small small — wait 10 seconds before next shout.';
  end if;
  insert into public.crossover_shouts (player_id, msg) values (auth.uid(), left(trim(p_msg), 120));
end; $$;

create or replace function public.crossover_shouts()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  return coalesce((
    select jsonb_agg(row_to_json(t)) from (
      select p.username, s.msg, s.created_at
      from public.crossover_shouts s
      join public.profiles p on p.id = s.player_id
      order by s.created_at desc limit 30
    ) t
  ), '[]'::jsonb);
end; $$;

create or replace function public.crossover_board()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  return coalesce((
    select jsonb_agg(row_to_json(t)) from (
      select p.username, c.amount, c.claimed_at
      from public.new_year_claims c
      join public.profiles p on p.id = c.player_id
      order by c.claimed_at asc limit 20
    ) t
  ), '[]'::jsonb);
end; $$;

revoke all on function public.rsvp_crossover() from public, anon;
revoke all on function public.crossover_stats() from public, anon;
revoke all on function public.post_shout(text) from public, anon;
revoke all on function public.crossover_shouts() from public, anon;
revoke all on function public.crossover_board() from public, anon;
grant execute on function public.rsvp_crossover() to authenticated;
grant execute on function public.crossover_stats() to authenticated;
grant execute on function public.post_shout(text) to authenticated;
grant execute on function public.crossover_shouts() to authenticated;
grant execute on function public.crossover_board() to authenticated;
