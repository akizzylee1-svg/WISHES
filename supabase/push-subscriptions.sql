create table if not exists public.push_subscriptions (
  player_id uuid primary key,
  sub text not null,
  updated_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
create or replace function public.save_push_subscription(p_sub text)
returns boolean language plpgsql security definer set search_path = public as $$
begin
  insert into public.push_subscriptions (player_id, sub)
  values (auth.uid(), p_sub)
  on conflict (player_id) do update set sub = excluded.sub, updated_at = now();
  return true;
end $$;
grant execute on function public.save_push_subscription(text) to authenticated;
