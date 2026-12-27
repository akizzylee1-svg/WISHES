-- Santa's Vault: request a specific amount of money.
-- Run once in the Supabase SQL Editor of the v2 project. Safe to re-run.
-- The person you ask sees it in their inbox and can approve or decline
-- (existing answer_request flow moves the money).

create or replace function public.ask_money_amount(p_to uuid, p_amount bigint)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Sign in first.'; end if;
  if p_to is null or p_to = uid then raise exception 'Pick another player.'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter an amount.'; end if;
  if p_amount > 10000000 then raise exception 'Maximum request is ₦10,000,000.'; end if;
  if not exists (select 1 from public.profiles where id = p_to) then
    raise exception 'That player no dey vault.';
  end if;
  -- One pending request per pair, so nobody gets spammed.
  if exists (
    select 1 from public.requests
    where from_id = uid and to_id = p_to
      and coalesce(status, 'pending') = 'pending'
  ) then
    raise exception 'You already get pending request with this person.';
  end if;
  insert into public.requests (from_id, to_id, amount)
  values (uid, p_to, p_amount);
end;
$$;

revoke all on function public.ask_money_amount(uuid, bigint) from public, anon;
grant execute on function public.ask_money_amount(uuid, bigint) to authenticated;
