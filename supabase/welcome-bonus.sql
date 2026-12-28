create table if not exists public.welcome_claims (player_id uuid primary key, amount bigint not null, claimed_at timestamptz not null default now());
alter table public.welcome_claims enable row level security;
create or replace function public.claim_welcome()
returns bigint language plpgsql security definer set search_path = public as $fn$
declare n int; amt bigint := 20000000;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if exists (select 1 from public.welcome_claims where player_id = auth.uid()) then raise exception 'Welcome bonus don already collect.'; end if;
  select count(*) into n from public.welcome_claims;
  if n >= 100 then raise exception 'First 100 welcome bonus don finish.'; end if;
  insert into public.welcome_claims(player_id, amount) values (auth.uid(), amt);
  update public.profiles set balance = balance + amt where id = auth.uid();
  return amt;
end;
$fn$;
create or replace function public.welcome_status()
returns jsonb language plpgsql security definer set search_path = public as $fn$
declare n int; mine boolean;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select count(*) into n from public.welcome_claims;
  mine := exists (select 1 from public.welcome_claims where player_id = auth.uid());
  return jsonb_build_object('claimed_count', n, 'left', greatest(0, 100 - n), 'mine', mine, 'amount', 20000000);
end;
$fn$;
revoke all on function public.claim_welcome() from public, anon;
revoke all on function public.welcome_status() from public, anon;
grant execute on function public.claim_welcome() to authenticated;
grant execute on function public.welcome_status() to authenticated;
