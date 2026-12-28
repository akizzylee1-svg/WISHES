create table if not exists public.booking_codes (
  code text primary key,
  legs jsonb not null,
  created_by uuid,
  created_at timestamptz not null default now()
);
alter table public.booking_codes enable row level security;
create or replace function public.create_booking_code(p_legs jsonb)
returns text language plpgsql security definer set search_path = public as $$
declare c text; tries int := 0;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_legs is null or jsonb_typeof(p_legs) <> 'array' or jsonb_array_length(p_legs) < 1 or jsonb_array_length(p_legs) > 20 then
    raise exception 'Select 1 to 20 games first.';
  end if;
  loop
    tries := tries + 1;
    c := upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
    begin
      insert into public.booking_codes(code, legs, created_by) values (c, p_legs, auth.uid());
      return c;
    exception when unique_violation then
      if tries > 20 then raise; end if;
    end;
  end loop;
end; $$;
create or replace function public.get_booking_code(p_code text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r jsonb;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select legs into r from public.booking_codes where code = upper(trim(p_code));
  if r is null then raise exception 'Booking code not found.'; end if;
  return r;
end; $$;
revoke all on function public.create_booking_code(jsonb) from public, anon;
revoke all on function public.get_booking_code(text) from public, anon;
grant execute on function public.create_booking_code(jsonb) to authenticated;
grant execute on function public.get_booking_code(text) to authenticated;
