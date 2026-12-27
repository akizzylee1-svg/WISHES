-- New Year Vault: bot player count (for user-growth updates to admin).
-- Run once in Supabase SQL Editor (v2 project). Safe to re-run.
create or replace function public.bot_player_count(p_secret text)
returns jsonb language plpgsql security definer set search_path = public as $$
begin
  if not public._bot_ok(p_secret) then raise exception 'Bot secret wrong.'; end if;
  return jsonb_build_object(
    'players', (select count(*) from public.profiles),
    'latest', (select coalesce(jsonb_agg(username order by created_at desc), '[]'::jsonb)
                 from (select username, created_at from public.profiles
                        order by created_at desc limit 5) t)
  );
end; $$;
revoke all on function public.bot_player_count(text) from public;
grant execute on function public.bot_player_count(text) to anon, authenticated;
