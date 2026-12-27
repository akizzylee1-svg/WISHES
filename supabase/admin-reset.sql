-- Admin can reset a player's password when they have no recovery code.
create extension if not exists pgcrypto;
create or replace function public.admin_reset_password(p_username text,p_new_password text)
returns jsonb language plpgsql security definer set search_path=public,extensions as $$
declare prof record;
begin
  if not public._is_admin() then raise exception 'Admin only.'; end if;
  if length(coalesce(p_new_password,''))<8 then raise exception 'Password need at least 8 characters.'; end if;
  select id into prof from public.profiles where lower(username)=lower(p_username);
  if prof.id is null then raise exception 'Player no dey.'; end if;
  update auth.users set encrypted_password=crypt(p_new_password,gen_salt('bf')),updated_at=now() where id=prof.id;
  delete from public.recovery_codes where player_id=prof.id;
  return jsonb_build_object('ok',true);
end; $$;
revoke all on function public.admin_reset_password(text,text) from public,anon;
grant execute on function public.admin_reset_password(text,text) to authenticated;
