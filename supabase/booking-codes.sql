create table if not exists public.booking_codes (code text primary key, legs jsonb not null, created_by uuid, created_at timestamptz not null default now());
alter table public.booking_codes enable row level security;
drop policy if exists booking_codes_read on public.booking_codes;
drop policy if exists booking_codes_insert on public.booking_codes;
create policy booking_codes_read on public.booking_codes for select to authenticated using (true);
create policy booking_codes_insert on public.booking_codes for insert to authenticated with check (created_by = auth.uid());
