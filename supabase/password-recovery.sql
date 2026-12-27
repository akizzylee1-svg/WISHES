-- Password recovery via one-time recovery code (username accounts, no real email).
create extension if not exists pgcrypto;
create table if not exists public.recovery_codes(
  player_id uuid primary key references public.profiles(id) on delete cascade,
  code_hash text not null, created_at timestamptz not null default now());
alter table public.recovery_codes enable row level security;

create or replace function public.set_recovery_code(p_code text)
returns jsonb language plpgsql security definer set search_path=public,extensions as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if length(coalesce(p_code,''))<8 then raise exception 'Code too short.'; end if;
  insert into public.recovery_codes(player_id,code_hash)
  values(auth.uid(),encode(digest(upper(p_code),'sha256'),'hex'))
  on conflict(player_id) do update set code_hash=excluded.code_hash,created_at=now();
  return jsonb_build_object('ok',true);
end; $$;

create or replace function public.reset_password_with_code(p_username text,p_code text,p_new_password text)
returns jsonb language plpgsql security definer set search_path=public,extensions as $$
declare prof record; rc record;
begin
  if length(coalesce(p_new_password,''))<8 then raise exception 'New password need at least 8 characters.'; end if;
  select id into prof from public.profiles where lower(username)=lower(p_username);
  if prof.id is null then raise exception 'Username or code no correct.'; end if;
  select * into rc from public.recovery_codes where player_id=prof.id;
  if rc.code_hash is null or rc.code_hash<>encode(digest(upper(trim(p_code)),'sha256'),'hex') then
    raise exception 'Username or code no correct.';
  end if;
  update auth.users set encrypted_password=crypt(p_new_password,gen_salt('bf')),updated_at=now()
  where id=prof.id;
  delete from public.recovery_codes where player_id=prof.id;
  return jsonb_build_object('ok',true);
end; $$;

revoke all on function public.set_recovery_code(text) from public,anon;
grant execute on function public.set_recovery_code(text) to authenticated;
grant execute on function public.reset_password_with_code(text,text,text) to anon,authenticated;
