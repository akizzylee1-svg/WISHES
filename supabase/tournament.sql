-- New Year Vault: First Week tournament (Jan 1-7, 2027).
-- Run once in the Supabase SQL Editor of the v2 project. Safe to re-run.
-- Every increase to a player's total_sent during Jan 1-7 (Lagos) counts
-- as tournament points (gifts + chop money sent). After Jan 7, prizes
-- pay automatically on the next visit: 1st ₦2,000,000, 2nd ₦1,000,000,
-- 3rd ₦500,000.

create table if not exists public.tournament_points (
  player_id uuid primary key references public.profiles(id) on delete cascade,
  points bigint not null default 0,
  updated_at timestamptz not null default now()
);
alter table public.tournament_points enable row level security;

create table if not exists public.tournament_payouts (
  player_id uuid primary key references public.profiles(id) on delete cascade,
  place int not null,
  amount bigint not null,
  paid_at timestamptz not null default now()
);
alter table public.tournament_payouts enable row level security;
-- No client policies: only the trigger/functions below touch these tables.

create or replace function public._tournament_track()
returns trigger language plpgsql security definer set search_path = public as $$
declare today date := (now() at time zone 'Africa/Lagos')::date; delta bigint;
begin
  delta := coalesce(new.total_sent,0) - coalesce(old.total_sent,0);
  if delta > 0 and today >= date '2027-01-01' and today <= date '2027-01-07' then
    insert into public.tournament_points (player_id, points)
    values (new.id, delta)
    on conflict (player_id) do update
      set points = public.tournament_points.points + excluded.points,
          updated_at = now();
  end if;
  return new;
end; $$;

drop trigger if exists tournament_track on public.profiles;
create trigger tournament_track
  after update of total_sent on public.profiles
  for each row execute function public._tournament_track();

create or replace function public._tournament_settle()
returns void language plpgsql security definer set search_path = public as $$
declare today date := (now() at time zone 'Africa/Lagos')::date;
  r record; prize bigint;
begin
  if today <= date '2027-01-07' then return; end if;
  if exists (select 1 from public.tournament_payouts) then return; end if;
  for r in
    select player_id, points,
           row_number() over (order by points desc, updated_at asc) as place
      from public.tournament_points
     where points > 0
     order by points desc, updated_at asc
     limit 3
  loop
    prize := case r.place when 1 then 2000000 when 2 then 1000000 else 500000 end;
    insert into public.tournament_payouts (player_id, place, amount)
    values (r.player_id, r.place, prize)
    on conflict (player_id) do nothing;
    if found then
      update public.profiles set balance = balance + prize where id = r.player_id;
    end if;
  end loop;
end; $$;

create or replace function public.tournament_board()
returns jsonb language plpgsql security definer set search_path = public as $$
declare today date := (now() at time zone 'Africa/Lagos')::date; board jsonb; mine jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  perform public._tournament_settle();
  select coalesce(jsonb_agg(row_to_json(t)), '[]'::jsonb) into board from (
    select p.username, tp.points,
           (select amount from public.tournament_payouts pay where pay.player_id = tp.player_id) as prize
      from public.tournament_points tp
      join public.profiles p on p.id = tp.player_id
     where tp.points > 0
     order by tp.points desc, tp.updated_at asc
     limit 20
  ) t;
  select jsonb_build_object('points', coalesce(points,0)) into mine
    from public.tournament_points where player_id = auth.uid();
  return jsonb_build_object(
    'board', board,
    'my_points', coalesce((mine->>'points')::bigint, 0),
    'state', case when today < date '2027-01-01' then 'upcoming'
                  when today <= date '2027-01-07' then 'live'
                  else 'finished' end
  );
end; $$;

revoke all on function public._tournament_track() from public, anon, authenticated;
revoke all on function public._tournament_settle() from public, anon, authenticated;
revoke all on function public.tournament_board() from public, anon;
grant execute on function public.tournament_board() to authenticated;
