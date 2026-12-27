-- New Year Vault: admin panel (owner only).
-- Run once in the Supabase SQL Editor of the v2 project. Safe to re-run.
-- IMPORTANT: after running, open the game and tap "Claim admin" in the
-- Admin tab immediately. The FIRST player to claim becomes the only
-- admin. After that, nobody else can claim it.

create table if not exists public.vault_admins (
  player_id uuid primary key references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.vault_admins enable row level security;

create table if not exists public.announcements (
  id bigint generated always as identity primary key,
  msg text not null check (char_length(msg) between 1 and 200),
  created_at timestamptz not null default now()
);
alter table public.announcements enable row level security;
-- No client policies: only the functions below touch these tables.

create or replace function public._is_admin()
returns boolean language sql security definer set search_path = public as $$
  select exists (select 1 from public.vault_admins where player_id = auth.uid());
$$;

create or replace function public.claim_admin()
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if exists (select 1 from public.vault_admins) then
    raise exception 'Admin don already claim.';
  end if;
  insert into public.vault_admins (player_id) values (auth.uid());
end; $$;

create or replace function public.admin_stats()
returns jsonb language plpgsql security definer set search_path = public as $$
declare players int; total_bal bigint; total_sent bigint; rsvps int; shouts int;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if not public._is_admin() then raise exception 'No be you be admin.'; end if;
  select count(*), coalesce(sum(balance),0), coalesce(sum(total_sent),0)
    into players, total_bal, total_sent from public.profiles;
  select count(*) into rsvps from public.crossover_rsvps;
  select count(*) into shouts from public.crossover_shouts;
  return jsonb_build_object(
    'players', players, 'total_balance', total_bal,
    'total_sent', total_sent, 'rsvps', rsvps, 'shouts', shouts);
end; $$;

create or replace function public.admin_players()
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public._is_admin() then raise exception 'No be you be admin.'; end if;
  return coalesce((
    select jsonb_agg(row_to_json(t)) from (
      select username, balance, total_sent, total_received
        from public.profiles
       order by balance desc
       limit 50
    ) t
  ), '[]'::jsonb);
end; $$;

create or replace function public.admin_adjust(p_username text, p_amount bigint)
returns void language plpgsql security definer set search_path = public as $$
declare target uuid;
begin
  if not public._is_admin() then raise exception 'No be you be admin.'; end if;
  select id into target from public.profiles where username = p_username;
  if target is null then raise exception 'Player not found.'; end if;
  update public.profiles
     set balance = greatest(0, balance + p_amount)
   where id = target;
end; $$;

create or replace function public.admin_announce(p_msg text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public._is_admin() then raise exception 'No be you be admin.'; end if;
  if p_msg is null or char_length(trim(p_msg)) < 1 then raise exception 'Write announcement first.'; end if;
  insert into public.announcements (msg) values (left(trim(p_msg), 200));
end; $$;

create or replace function public.latest_announcement()
returns jsonb language plpgsql security definer set search_path = public as $$
declare row record;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select msg, created_at into row from public.announcements order by id desc limit 1;
  if not found then return null; end if;
  return jsonb_build_object('msg', row.msg, 'created_at', row.created_at);
end; $$;

revoke all on function public._is_admin() from public, anon, authenticated;
revoke all on function public.claim_admin() from public, anon;
revoke all on function public.admin_stats() from public, anon;
revoke all on function public.admin_players() from public, anon;
revoke all on function public.admin_adjust(text, bigint) from public, anon;
revoke all on function public.admin_announce(text) from public, anon;
revoke all on function public.latest_announcement() from public, anon;
grant execute on function public.claim_admin() to authenticated;
grant execute on function public.admin_stats() to authenticated;
grant execute on function public.admin_players() to authenticated;
grant execute on function public.admin_adjust(text, bigint) to authenticated;
grant execute on function public.admin_announce(text) to authenticated;
grant execute on function public.latest_announcement() to authenticated;
