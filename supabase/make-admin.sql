-- Make AKIZZY the New Year Vault admin.
-- Run once in the Supabase SQL Editor. Safe to re-run.

insert into public.vault_admins (player_id)
select id from public.profiles
where lower(username) = 'akizzy'
on conflict (player_id) do nothing;

-- Proof: should list akizzy
select p.username, a.created_at
from public.vault_admins a
join public.profiles p on p.id = a.player_id;
