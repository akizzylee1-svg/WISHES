create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null check (username ~ '^[A-Za-z0-9_]{3,20}$'),
  avatar text not null default '🎅',
  created_at timestamptz not null default now()
);

create unique index if not exists profiles_username_lower_unique
  on public.profiles (lower(username));

create table if not exists public.wallets (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  balance bigint not null default 10000000 check (balance >= 0),
  total_sent bigint not null default 0 check (total_sent >= 0),
  total_received bigint not null default 0 check (total_received >= 0),
  last_spin_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.gift_catalog (
  id text primary key,
  name text not null,
  icon text not null,
  price bigint not null check (price > 0),
  active boolean not null default true
);

insert into public.gift_catalog (id, name, icon, price) values
  ('chin-chin', 'Chin-chin tin', '🍪', 10000),
  ('ankara', 'Ankara outfit', '👗', 50000),
  ('jollof-hamper', 'Jollof rice hamper', '🍚', 100000),
  ('turkey', 'Christmas turkey', '🦃', 150000),
  ('tecno-phone', 'Tecno phone', '📱', 250000),
  ('gaming-console', 'Gaming console', '🎮', 500000),
  ('luxury-watch', 'Luxury watch', '⌚', 1500000),
  ('diamond-ring', 'Diamond ring', '💍', 5000000),
  ('toyota-camry', 'Toyota Camry', '🚗', 8500000)
on conflict (id) do update set
  name = excluded.name,
  icon = excluded.icon,
  price = excluded.price,
  active = true;

create table if not exists public.gifts (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles (id),
  recipient_id uuid not null references public.profiles (id),
  catalog_id text not null references public.gift_catalog (id),
  gift_name text not null,
  gift_icon text not null,
  amount bigint not null check (amount > 0),
  note text not null default '' check (char_length(note) <= 200),
  wrapping_paper text not null check (wrapping_paper in ('Classic red', 'Ankara gold', 'Snow white', 'Jollof party')),
  anonymous boolean not null default false,
  opened_at timestamptz,
  created_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);

alter table public.gifts alter column catalog_id drop not null;
alter table public.gifts add column if not exists kind text not null default 'gift'
  check (kind in ('gift', 'cash'));

create index if not exists gifts_sender_created_idx on public.gifts (sender_id, created_at desc);
create index if not exists gifts_recipient_created_idx on public.gifts (recipient_id, created_at desc);

create table if not exists public.wheel_spins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id),
  prize bigint not null check (prize > 0),
  created_at timestamptz not null default now()
);

create index if not exists wheel_spins_created_idx on public.wheel_spins (created_at desc);

create table if not exists public.vault_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  event_type text not null check (event_type in ('gift_sent', 'gift_received', 'gift_opened')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists vault_events_user_created_idx
  on public.vault_events (user_id, created_at desc);

create or replace function public.create_vault_player()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  player_username text := trim(coalesce(new.raw_user_meta_data ->> 'username', ''));
  player_avatar text := coalesce(new.raw_user_meta_data ->> 'avatar', '🎅');
begin
  if player_username !~ '^[A-Za-z0-9_]{3,20}$' then
    raise exception 'Username must be 3 to 20 letters, numbers, or underscores';
  end if;

  if player_avatar not in ('🎅', '🧑🏽‍🎄', '🦌', '🎄', '⭐') then
    player_avatar := '🎅';
  end if;

  insert into public.profiles (id, username, avatar)
  values (new.id, player_username, player_avatar);
  insert into public.wallets (user_id) values (new.id);
  return new;
end;
$$;
drop trigger if exists on_auth_user_created_vault_player on auth.users;
create trigger on_auth_user_created_vault_player
  after insert on auth.users
  for each row execute function public.create_vault_player();

create or replace function public.send_gift(
  p_recipient_username text,
  p_gift_id text,
  p_note text default '',
  p_wrapping_paper text default 'Classic red',
  p_anonymous boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  sender uuid := auth.uid();
  recipient uuid;
  selected_gift public.gift_catalog%rowtype;
  sender_balance bigint;
  gift_record public.gifts%rowtype;
begin
  if sender is null then
    raise exception 'Sign in to send gifts';
  end if;
  if p_recipient_username is null or length(trim(p_recipient_username)) not between 3 and 20 then
    raise exception 'Choose a valid recipient username';
  end if;
  if p_note is not null and char_length(p_note) > 200 then
    raise exception 'Gift notes must be 200 characters or fewer';
  end if;
  if p_wrapping_paper not in ('Classic red', 'Ankara gold', 'Snow white', 'Jollof party') then
    raise exception 'Choose valid wrapping paper';
  end if;

  select id into recipient
  from public.profiles
  where lower(username) = lower(trim(p_recipient_username));
  if recipient is null then
    raise exception 'No player has that username';
  end if;
  if recipient = sender then
    raise exception 'You cannot send a gift to yourself';
  end if;

  select * into selected_gift
  from public.gift_catalog
  where id = p_gift_id and active;
  if not found then
    raise exception 'That gift is not available';
  end if;

  perform 1
  from public.wallets
  where user_id in (sender, recipient)
  order by user_id
  for update;

  select balance into sender_balance
  from public.wallets
  where user_id = sender;
  if sender_balance is null or sender_balance < selected_gift.price then
    raise exception 'Insufficient balance';
  end if;

  update public.wallets
  set balance = balance - selected_gift.price,
      total_sent = total_sent + selected_gift.price
  where user_id = sender;

  insert into public.gifts (
    sender_id, recipient_id, catalog_id, gift_name, gift_icon, amount,
    note, wrapping_paper, anonymous
  ) values (
    sender, recipient, selected_gift.id, selected_gift.name, selected_gift.icon,
    selected_gift.price, trim(coalesce(p_note, '')), p_wrapping_paper,
    coalesce(p_anonymous, false)
  )
  returning * into gift_record;

  insert into public.vault_events (user_id, event_type, payload)
  values
    (sender, 'gift_sent', jsonb_build_object('gift_id', gift_record.id)),
    (recipient, 'gift_received', jsonb_build_object('gift_id', gift_record.id));

  return jsonb_build_object('gift_id', gift_record.id, 'amount', gift_record.amount);
end;
$$;

create or replace function public.send_money(
  p_recipient_username text,
  p_amount bigint,
  p_note text default '',
  p_wrapping_paper text default 'Classic red',
  p_anonymous boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  sender uuid := auth.uid();
  recipient uuid;
  sender_balance bigint;
  transfer_record public.gifts%rowtype;
begin
  if sender is null then
    raise exception 'Sign in to send money';
  end if;
  if p_recipient_username is null or length(trim(p_recipient_username)) not between 3 and 20 then
    raise exception 'Choose a valid recipient username';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount > 10000000 then
    raise exception 'Enter an amount between ₦1 and ₦10,000,000';
  end if;
  if p_note is not null and char_length(p_note) > 200 then
    raise exception 'Gift notes must be 200 characters or fewer';
  end if;
  if p_wrapping_paper not in ('Classic red', 'Ankara gold', 'Snow white', 'Jollof party') then
    raise exception 'Choose valid wrapping paper';
  end if;

  select id into recipient
  from public.profiles
  where lower(username) = lower(trim(p_recipient_username));
  if recipient is null then
    raise exception 'No player has that username';
  end if;
  if recipient = sender then
    raise exception 'You cannot send money to yourself';
  end if;

  perform 1
  from public.wallets
  where user_id in (sender, recipient)
  order by user_id
  for update;

  select balance into sender_balance
  from public.wallets
  where user_id = sender;
  if sender_balance is null or sender_balance < p_amount then
    raise exception 'Insufficient balance';
  end if;

  update public.wallets
  set balance = balance - p_amount,
      total_sent = total_sent + p_amount
  where user_id = sender;

  insert into public.gifts (
    sender_id, recipient_id, catalog_id, kind, gift_name, gift_icon, amount,
    note, wrapping_paper, anonymous
  ) values (
    sender, recipient, null, 'cash', 'Cash transfer', '💸', p_amount,
    trim(coalesce(p_note, '')), p_wrapping_paper, coalesce(p_anonymous, false)
  )
  returning * into transfer_record;

  insert into public.vault_events (user_id, event_type, payload)
  values
    (sender, 'gift_sent', jsonb_build_object('gift_id', transfer_record.id)),
    (recipient, 'gift_received', jsonb_build_object('gift_id', transfer_record.id));

  return jsonb_build_object('gift_id', transfer_record.id, 'amount', transfer_record.amount);
end;
$$;

drop function if exists public.get_my_gifts();
create or replace function public.get_my_gifts()
returns table (
  id uuid,
  sender_id uuid,
  recipient_id uuid,
  gift_name text,
  gift_icon text,
  kind text,
  amount bigint,
  note text,
  wrapping_paper text,
  anonymous boolean,
  opened_at timestamptz,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select g.id,
         case when g.sender_id = auth.uid() or not g.anonymous then g.sender_id else null::uuid end,
         g.recipient_id,
         g.gift_name,
         g.gift_icon,
         g.kind,
         g.amount,
         g.note,
         g.wrapping_paper,
         g.anonymous,
         g.opened_at,
         g.created_at
  from public.gifts g
  where g.sender_id = auth.uid() or g.recipient_id = auth.uid()
  order by g.created_at desc
  limit 50;
$$;

drop function if exists public.open_received_gift(uuid);
create or replace function public.open_received_gift(p_gift_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  received_gift public.gifts%rowtype;
begin
  if auth.uid() is null then
    raise exception 'Sign in to open gifts';
  end if;

  select * into received_gift
  from public.gifts
  where id = p_gift_id and recipient_id = auth.uid()
  for update;
  if not found then
    raise exception 'Gift not found in your inbox';
  end if;

  if received_gift.opened_at is null then
    if received_gift.kind = 'cash' then
      update public.wallets
      set balance = balance + received_gift.amount,
          total_received = total_received + received_gift.amount
      where user_id = auth.uid();
    end if;

    update public.gifts
    set opened_at = now()
    where id = received_gift.id
    returning * into received_gift;

    insert into public.vault_events (user_id, event_type, payload)
    values (auth.uid(), 'gift_opened', jsonb_build_object('gift_id', received_gift.id));
  end if;

  return jsonb_build_object(
    'kind', received_gift.kind,
    'amount', received_gift.amount,
    'gift_name', received_gift.gift_name,
    'opened_at', received_gift.opened_at
  );
end;
$$;

create or replace function public.spin_bonus_wheel()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  player uuid := auth.uid();
  wallet public.wallets%rowtype;
  prizes bigint[] := array[50000, 250000, 100000, 1000000, 75000, 500000, 150000, 2500000];
  selected_prize bigint;
  updated_balance bigint;
begin
  if player is null then
    raise exception 'Sign in to spin';
  end if;

  select * into wallet
  from public.wallets
  where user_id = player
  for update;

  if wallet.user_id is null then
    raise exception 'Wallet not found';
  end if;
  if wallet.last_spin_at is not null and wallet.last_spin_at > now() - interval '10 minutes' then
    raise exception 'The bonus wheel is still cooling down';
  end if;

  selected_prize := prizes[floor(random() * array_length(prizes, 1))::integer + 1];
  update public.wallets
  set balance = balance + selected_prize,
      last_spin_at = now()
  where user_id = player
  returning balance into updated_balance;

  insert into public.wheel_spins (user_id, prize) values (player, selected_prize);
  perform public.record_daily_challenge('spin');
  return jsonb_build_object('prize', selected_prize, 'balance', updated_balance);
end;
$$;

create or replace function public.get_vault_leaderboard()
returns table (username text, avatar text, balance bigint, total_sent bigint)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select p.username, p.avatar, w.balance, w.total_sent
  from public.profiles p
  join public.wallets w on w.user_id = p.id
  where auth.uid() is not null
  order by w.total_sent desc, p.username
  limit 20;
$$;

drop function if exists public.get_recent_gift_activity();
create or replace function public.get_recent_gift_activity()
returns table (
  activity_id uuid,
  sender_name text,
  recipient_name text,
  gift_name text,
  gift_icon text,
  kind text,
  amount bigint,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select g.id,
         case when g.anonymous then 'Secret Santa' else sender.username end,
         recipient.username,
         g.gift_name,
         g.gift_icon,
         g.kind,
         g.amount,
         g.created_at
  from public.gifts g
  join public.profiles sender on sender.id = g.sender_id
  join public.profiles recipient on recipient.id = g.recipient_id
  where auth.uid() is not null
  order by g.created_at desc
  limit 10;
$$;

create or replace function public.get_recent_wheel_spins()
returns table (spin_id uuid, username text, avatar text, prize bigint, created_at timestamptz)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select s.id, p.username, p.avatar, s.prize, s.created_at
  from public.wheel_spins s
  join public.profiles p on p.id = s.user_id
  where auth.uid() is not null
  order by s.created_at desc
  limit 10;
$$;

alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.gift_catalog enable row level security;
alter table public.gifts enable row level security;
alter table public.wheel_spins enable row level security;
alter table public.vault_events enable row level security;

drop policy if exists "Authenticated users can find profiles" on public.profiles;
create policy "Authenticated users can find profiles"
  on public.profiles for select to authenticated using (true);

drop policy if exists "Users can view their own wallet" on public.wallets;
create policy "Users can view their own wallet"
  on public.wallets for select to authenticated using (user_id = auth.uid());

drop policy if exists "Authenticated users can view gift catalog" on public.gift_catalog;
create policy "Authenticated users can view gift catalog"
  on public.gift_catalog for select to authenticated using (active);

drop policy if exists "Authenticated users can view wheel activity" on public.wheel_spins;
create policy "Authenticated users can view wheel activity"
  on public.wheel_spins for select to authenticated using (true);

drop policy if exists "Users can view their own vault events" on public.vault_events;
create policy "Users can view their own vault events"
  on public.vault_events for select to authenticated using (user_id = auth.uid());

revoke all on public.profiles, public.wallets, public.gift_catalog, public.gifts, public.wheel_spins, public.vault_events from anon, authenticated;
grant select (id, username, avatar) on public.profiles to authenticated;
grant select on public.wallets, public.gift_catalog, public.wheel_spins, public.vault_events to authenticated;

revoke all on function public.create_vault_player() from public, anon, authenticated;
revoke all on function public.send_gift(text, text, text, text, boolean) from public, anon;
revoke all on function public.send_money(text, bigint, text, text, boolean) from public, anon;
revoke all on function public.get_my_gifts() from public, anon;
revoke all on function public.open_received_gift(uuid) from public, anon;
revoke all on function public.spin_bonus_wheel() from public, anon;
revoke all on function public.get_vault_leaderboard() from public, anon;
revoke all on function public.get_recent_gift_activity() from public, anon;
revoke all on function public.get_recent_wheel_spins() from public, anon;
grant execute on function public.send_gift(text, text, text, text, boolean) to authenticated;
grant execute on function public.send_money(text, bigint, text, text, boolean) to authenticated;
grant execute on function public.get_my_gifts() to authenticated;
grant execute on function public.open_received_gift(uuid) to authenticated;
grant execute on function public.spin_bonus_wheel() to authenticated;
grant execute on function public.get_vault_leaderboard() to authenticated;
grant execute on function public.get_recent_gift_activity() to authenticated;
grant execute on function public.get_recent_wheel_spins() to authenticated;

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'gifts'
  ) then
    execute 'alter publication supabase_realtime add table public.gifts';
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'wheel_spins'
  ) then
    execute 'alter publication supabase_realtime add table public.wheel_spins';
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'vault_events'
  ) then
    execute 'alter publication supabase_realtime add table public.vault_events';
  end if;
end;
$$;

alter table public.profiles add column if not exists birthday date;
alter table public.wallets add column if not exists streak integer not null default 0;
alter table public.wallets add column if not exists naughty integer not null default 0;
alter table public.wallets add column if not exists biggest_gift jsonb;
alter table public.gift_catalog add column if not exists category text not null default 'nice'
  check (category in ('nice', 'prank', 'mystery', 'naughty'));
alter table public.gift_catalog add column if not exists prank_badge text;
alter table public.gifts add column if not exists gift_category text not null default 'nice'
  check (gift_category in ('nice', 'prank', 'mystery', 'naughty'));
alter table public.gifts add column if not exists reveal_name text;
alter table public.gifts add column if not exists reveal_icon text;
alter table public.gifts add column if not exists reveal_cash bigint not null default 0;
alter table public.gifts add column if not exists claim_event_id uuid;
alter table public.vault_events drop constraint if exists vault_events_event_type_check;
alter table public.vault_events add constraint vault_events_event_type_check
  check (event_type in (
    'gift_sent', 'gift_received', 'gift_opened', 'auction', 'owambe',
    'jollof', 'prank', 'coal', 'lodge', 'chat'
  ));

insert into public.gift_catalog (id, name, icon, price, category, prank_badge) values
  ('chin-chin', 'Chin-chin tin', '🍪', 10000, 'nice', null),
  ('ankara', 'Ankara outfit', '👗', 50000, 'nice', null),
  ('jollof-hamper', 'Jollof rice hamper', '🍚', 100000, 'nice', null),
  ('turkey', 'Christmas turkey', '🦃', 150000, 'nice', null),
  ('tecno-phone', 'Tecno phone', '📱', 250000, 'nice', null),
  ('gaming-console', 'Gaming console', '🎮', 500000, 'nice', null),
  ('luxury-watch', 'Luxury watch', '⌚', 1500000, 'nice', null),
  ('diamond-ring', 'Diamond ring', '💍', 5000000, 'nice', null),
  ('toyota-camry', 'Toyota Camry', '🚗', 8500000, 'nice', null),
  ('coal', 'Lump of coal', '🪨', 50000, 'prank', 'Coal''d 🪨'),
  ('glitter', 'Glitter bomb', '✨', 150000, 'prank', 'Glittered ✨'),
  ('cushion', 'Whoopee cushion', '💨', 200000, 'prank', 'Pranked 💨'),
  ('ghana-bag', 'Ghana-must-go bag', '🧳', 300000, 'prank', 'Ghana-must-go 🧳'),
  ('mystery-box', 'Mystery box', '📦', 300000, 'mystery', null),
  ('naughty-notice', 'Naughty list notice', '📜', 1000000, 'naughty', 'On the naughty list 📜'),
  ('coal-delivery', 'Coal delivery', '🚚', 2000000, 'naughty', 'Coal delivered 🚚')
on conflict (id) do update set
  name = excluded.name,
  icon = excluded.icon,
  price = excluded.price,
  category = excluded.category,
  prank_badge = excluded.prank_badge,
  active = true;

create table if not exists public.wishlists (
  user_id uuid not null references public.profiles (id) on delete cascade,
  catalog_id text not null references public.gift_catalog (id),
  created_at timestamptz not null default now(),
  primary key (user_id, catalog_id)
);

create table if not exists public.player_collection (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  item_name text not null,
  item_icon text not null,
  source_gift_id uuid references public.gifts (id),
  created_at timestamptz not null default now()
);

create index if not exists player_collection_user_created_idx
  on public.player_collection (user_id, created_at desc);

create table if not exists public.player_pranks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  badge text not null,
  source_gift_id uuid not null references public.gifts (id),
  created_at timestamptz not null default now()
);

create table if not exists public.flash_drops (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  icon text not null,
  opening_bid bigint not null check (opening_bid > 0),
  current_bid bigint not null check (current_bid > 0),
  held_bid bigint not null default 0 check (held_bid >= 0),
  buy_now bigint not null check (buy_now > 0),
  top_bidder_id uuid references public.profiles (id),
  ends_at timestamptz not null,
  settled_at timestamptz,
  winner_id uuid references public.profiles (id),
  created_at timestamptz not null default now()
);

create index if not exists flash_drops_live_idx on public.flash_drops (ends_at) where settled_at is null;
alter table public.flash_drops add column if not exists held_bid bigint not null default 0 check (held_bid >= 0);

create table if not exists public.flash_drop_bids (
  id uuid primary key default gen_random_uuid(),
  drop_id uuid not null references public.flash_drops (id) on delete cascade,
  bidder_id uuid not null references public.profiles (id),
  amount bigint not null check (amount > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.owambe_fund (
  id boolean primary key default true check (id),
  goal bigint not null default 20000000 check (goal > 0),
  total bigint not null default 0 check (total >= 0)
);
insert into public.owambe_fund (id) values (true) on conflict (id) do nothing;

create table if not exists public.owambe_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id),
  amount bigint not null check (amount > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.owambe_claims (
  user_id uuid primary key references public.profiles (id),
  amount bigint not null check (amount >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.jollof_pots (
  user_id uuid primary key references public.profiles (id),
  cooked_at timestamptz not null default now()
);

create table if not exists public.jollof_votes (
  voter_id uuid primary key references public.profiles (id),
  pot_owner_id uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  check (voter_id <> pot_owner_id)
);

create table if not exists public.family_members (
  owner_id uuid not null references public.profiles (id) on delete cascade,
  member_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, member_id),
  check (owner_id <> member_id)
);

create table if not exists public.lodge_invites (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles (id),
  guest_id uuid not null references public.profiles (id),
  created_at timestamptz not null default now(),
  unique (host_id, guest_id),
  check (host_id <> guest_id)
);

create table if not exists public.lodge_stays (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references public.profiles (id),
  guest_id uuid not null unique references public.profiles (id),
  room text not null,
  hunger integer not null default 30 check (hunger between 0 and 100),
  satisfaction integer not null default 50 check (satisfaction between 0 and 100),
  updated_at timestamptz not null default now(),
  last_visit_at timestamptz,
  created_at timestamptz not null default now(),
  check (host_id <> guest_id)
);

create index if not exists lodge_stays_host_idx on public.lodge_stays (host_id);

create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles (id),
  recipient_id uuid not null references public.profiles (id),
  message text not null check (char_length(message) between 1 and 200),
  created_at timestamptz not null default now(),
  check (sender_id <> recipient_id)
);

create index if not exists chat_messages_pair_idx
  on public.chat_messages (sender_id, recipient_id, created_at desc);

create table if not exists public.coal_contributions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id),
  amount bigint not null check (amount > 0),
  created_at timestamptz not null default now()
);

create table if not exists public.coal_settlement (
  id boolean primary key default true check (id),
  settled_at timestamptz,
  winner_id uuid references public.profiles (id),
  amount bigint not null default 0 check (amount >= 0)
);
insert into public.coal_settlement (id) values (true) on conflict (id) do nothing;

create table if not exists public.daily_challenges (
  user_id uuid not null references public.profiles (id) on delete cascade,
  challenge_day date not null,
  challenge_key text not null,
  progress integer not null default 0 check (progress >= 0),
  claimed_at timestamptz,
  primary key (user_id, challenge_day, challenge_key)
);

alter table public.gifts alter column sender_id drop not null;
alter table public.gifts add column if not exists sender_name_snapshot text;

create or replace function public.create_vault_player()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  player_username text := trim(coalesce(new.raw_user_meta_data ->> 'username', ''));
  player_avatar text := coalesce(new.raw_user_meta_data ->> 'avatar', '🎅');
begin
  if player_username !~ '^[A-Za-z0-9_]{3,20}$' then
    raise exception 'Username must be 3 to 20 letters, numbers, or underscores';
  end if;
  if player_avatar not in ('🎅', '🧑🏽‍🎄', '🦌', '🎄', '⭐', '🧝', '☃️', '🍗') then
    player_avatar := '🎅';
  end if;

  insert into public.profiles (id, username, avatar)
  values (new.id, player_username, player_avatar);
  insert into public.wallets (user_id) values (new.id);
  insert into public.gifts (
    sender_id, sender_name_snapshot, recipient_id, catalog_id, kind, gift_category,
    gift_name, gift_icon, amount, note, wrapping_paper, anonymous
  ) values (
    null, 'Santa', new.id, null, 'cash', 'nice',
    'Welcome gift', '🎁', 100000, 'Welcome o! Enjoy your Christmas.', 'Ankara gold', false
  );
  return new;
end;
$$;

create or replace function public.send_gift(
  p_recipient_username text,
  p_gift_id text,
  p_note text default '',
  p_wrapping_paper text default 'Classic red',
  p_anonymous boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  sender uuid := auth.uid();
  recipient uuid;
  sender_name text;
  selected_gift public.gift_catalog%rowtype;
  sender_balance bigint;
  bonus bigint := 0;
  gift_record public.gifts%rowtype;
begin
  if sender is null then raise exception 'Sign in to send gifts'; end if;
  if p_recipient_username is null or length(trim(p_recipient_username)) not between 3 and 20 then
    raise exception 'Choose a valid recipient username';
  end if;
  if char_length(coalesce(p_note, '')) > 200 then raise exception 'Gift notes must be 200 characters or fewer'; end if;
  if p_wrapping_paper not in ('Classic red', 'Ankara gold', 'Snow white', 'Jollof party') then
    raise exception 'Choose valid wrapping paper';
  end if;

  select id into recipient from public.profiles where lower(username) = lower(trim(p_recipient_username));
  if recipient is null then raise exception 'No player has that username'; end if;
  if recipient = sender then raise exception 'You cannot send a gift to yourself'; end if;
  select * into selected_gift from public.gift_catalog where id = p_gift_id and active;
  if not found then raise exception 'That gift is not available'; end if;
  select username into sender_name from public.profiles where id = sender;

  select balance into sender_balance from public.wallets where user_id = sender for update;
  if sender_balance is null or sender_balance < selected_gift.price then
    raise exception 'Insufficient balance';
  end if;
  if selected_gift.category = 'nice' and exists (
    select 1 from public.wishlists where user_id = recipient and catalog_id = selected_gift.id
  ) then
    bonus := round(selected_gift.price * 0.10)::bigint;
  end if;

  update public.wallets
  set balance = balance - selected_gift.price + bonus,
      total_sent = total_sent + selected_gift.price,
      streak = case when selected_gift.category in ('prank', 'naughty') then 0 else streak + 1 end,
      naughty = naughty + case when selected_gift.category in ('prank', 'naughty') then 1 else 0 end,
      biggest_gift = case
        when coalesce((biggest_gift ->> 'amount')::bigint, 0) < selected_gift.price
          then jsonb_build_object('name', selected_gift.name, 'amount', selected_gift.price)
        else biggest_gift
      end
  where user_id = sender;

  insert into public.gifts (
    sender_id, sender_name_snapshot, recipient_id, catalog_id, kind, gift_category,
    gift_name, gift_icon, amount, note, wrapping_paper, anonymous
  ) values (
    sender, sender_name, recipient, selected_gift.id, 'gift', selected_gift.category,
    selected_gift.name, selected_gift.icon, selected_gift.price,
    trim(coalesce(p_note, '')), p_wrapping_paper, coalesce(p_anonymous, false)
  )
  returning * into gift_record;

  if selected_gift.category = 'naughty' then
    insert into public.coal_contributions (user_id, amount)
    values (sender, selected_gift.price);
  end if;

  insert into public.vault_events (user_id, event_type, payload)
  values
    (sender, 'gift_sent', jsonb_build_object('gift_id', gift_record.id)),
    (recipient, 'gift_received', jsonb_build_object('gift_id', gift_record.id));
  return jsonb_build_object('gift_id', gift_record.id, 'amount', gift_record.amount, 'wishlist_bonus', bonus);
end;
$$;

create or replace function public.send_money(
  p_recipient_username text,
  p_amount bigint,
  p_note text default '',
  p_wrapping_paper text default 'Classic red',
  p_anonymous boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  sender uuid := auth.uid();
  recipient uuid;
  sender_name text;
  sender_balance bigint;
  transfer_record public.gifts%rowtype;
begin
  if sender is null then raise exception 'Sign in to send money'; end if;
  if p_recipient_username is null or length(trim(p_recipient_username)) not between 3 and 20 then
    raise exception 'Choose a valid recipient username';
  end if;
  if p_amount is null or p_amount <= 0 or p_amount > 10000000 then
    raise exception 'Enter an amount between ₦1 and ₦10,000,000';
  end if;
  if char_length(coalesce(p_note, '')) > 200 then raise exception 'Notes must be 200 characters or fewer'; end if;
  if p_wrapping_paper not in ('Classic red', 'Ankara gold', 'Snow white', 'Jollof party') then
    raise exception 'Choose valid wrapping paper';
  end if;

  select id into recipient from public.profiles where lower(username) = lower(trim(p_recipient_username));
  if recipient is null then raise exception 'No player has that username'; end if;
  if recipient = sender then raise exception 'You cannot send money to yourself'; end if;
  select username into sender_name from public.profiles where id = sender;
  select balance into sender_balance from public.wallets where user_id = sender for update;
  if sender_balance is null or sender_balance < p_amount then raise exception 'Insufficient balance'; end if;

  update public.wallets
  set balance = balance - p_amount,
      total_sent = total_sent + p_amount,
      streak = streak + 1,
      biggest_gift = case
        when coalesce((biggest_gift ->> 'amount')::bigint, 0) < p_amount
          then jsonb_build_object('name', 'Chop money', 'amount', p_amount)
        else biggest_gift
      end
  where user_id = sender;

  insert into public.gifts (
    sender_id, sender_name_snapshot, recipient_id, catalog_id, kind, gift_category,
    gift_name, gift_icon, amount, note, wrapping_paper, anonymous
  ) values (
    sender, sender_name, recipient, null, 'cash', 'nice', 'Chop money', '💸',
    p_amount, trim(coalesce(p_note, '')), p_wrapping_paper, coalesce(p_anonymous, false)
  )
  returning * into transfer_record;

  insert into public.vault_events (user_id, event_type, payload)
  values
    (sender, 'gift_sent', jsonb_build_object('gift_id', transfer_record.id)),
    (recipient, 'gift_received', jsonb_build_object('gift_id', transfer_record.id));
  return jsonb_build_object('gift_id', transfer_record.id, 'amount', transfer_record.amount);
end;
$$;

drop function if exists public.get_my_gifts();
create function public.get_my_gifts()
returns table (
  id uuid,
  sender_id uuid,
  sender_name text,
  recipient_id uuid,
  gift_name text,
  gift_icon text,
  kind text,
  gift_category text,
  amount bigint,
  note text,
  wrapping_paper text,
  anonymous boolean,
  opened_at timestamptz,
  reveal_name text,
  reveal_icon text,
  reveal_cash bigint,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select g.id,
         case when g.sender_id = auth.uid() or not g.anonymous then g.sender_id else null::uuid end,
         case when g.anonymous and g.recipient_id = auth.uid() then 'Secret Santa'
              else coalesce(g.sender_name_snapshot, sender.username, 'Santa') end,
         g.recipient_id,
         g.gift_name,
         g.gift_icon,
         g.kind,
         g.gift_category,
         g.amount,
         g.note,
         g.wrapping_paper,
         g.anonymous,
         g.opened_at,
         g.reveal_name,
         g.reveal_icon,
         g.reveal_cash,
         g.created_at
  from public.gifts g
  left join public.profiles sender on sender.id = g.sender_id
  where g.sender_id = auth.uid() or g.recipient_id = auth.uid()
  order by g.created_at desc
  limit 100;
$$;

drop function if exists public.open_received_gift(uuid);
create function public.open_received_gift(p_gift_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  received_gift public.gifts%rowtype;
  catalog_item public.gift_catalog%rowtype;
  roll integer;
  cash_prize bigint := 0;
  item_name text;
  item_icon text;
begin
  if auth.uid() is null then raise exception 'Sign in to open gifts'; end if;
  select * into received_gift
  from public.gifts
  where id = p_gift_id and recipient_id = auth.uid()
  for update;
  if not found then raise exception 'Gift not found in your inbox'; end if;

  if received_gift.opened_at is null then
    if received_gift.kind = 'cash' then
      cash_prize := received_gift.amount;
      item_name := received_gift.gift_name;
      item_icon := received_gift.gift_icon;
    else
      select * into catalog_item from public.gift_catalog where id = received_gift.catalog_id;
      if received_gift.gift_category = 'mystery' then
        roll := floor(random() * 100)::integer + 1;
        if roll <= 16 then item_name := 'Puff-puff'; item_icon := '🍩';
        elsif roll <= 31 then item_name := 'Chin-chin'; item_icon := '🍪';
        elsif roll <= 43 then item_name := 'Meat pie'; item_icon := '🥟';
        elsif roll <= 53 then item_name := 'Popcorn'; item_icon := '🍿';
        elsif roll <= 63 then item_name := 'Chocolate bar'; item_icon := '🍫';
        elsif roll <= 71 then item_name := 'Zobo drink'; item_icon := '🥤';
        elsif roll <= 78 then item_name := 'Suya'; item_icon := '🍢';
        elsif roll <= 84 then item_name := 'Birthday cake'; item_icon := '🎂';
        elsif roll <= 88 then
          item_name := 'Cash surprise'; item_icon := '💰';
          cash_prize := floor(100000 + random() * 900001)::bigint;
        elsif roll <= 94 then item_name := 'Concert ticket'; item_icon := '🎫';
        elsif roll <= 99 then item_name := 'Virtual electro night pass'; item_icon := '🎧';
        else item_name := 'Tickets to Doomsday'; item_icon := '🎟️';
        end if;
      elsif received_gift.gift_category in ('prank', 'naughty') then
        if catalog_item.prank_badge is not null then
          insert into public.player_pranks (user_id, badge, source_gift_id)
          values (auth.uid(), catalog_item.prank_badge, received_gift.id);
        end if;
        item_name := catalog_item.name;
        item_icon := catalog_item.icon;
      else
        item_name := catalog_item.name;
        item_icon := catalog_item.icon;
      end if;

      if received_gift.gift_category not in ('prank', 'naughty') then
        insert into public.player_collection (user_id, item_name, item_icon, source_gift_id)
        values (auth.uid(), item_name, item_icon, received_gift.id);
      end if;

      if cash_prize > 0 then
        update public.wallets
        set balance = balance + cash_prize,
            total_received = total_received + cash_prize
        where user_id = auth.uid();
      end if;
    end if;

    update public.gifts
    set opened_at = now(), reveal_name = item_name, reveal_icon = item_icon, reveal_cash = cash_prize
    where id = received_gift.id
    returning * into received_gift;

    insert into public.vault_events (user_id, event_type, payload)
    values (auth.uid(), 'gift_opened', jsonb_build_object('gift_id', received_gift.id));
    perform public.record_daily_challenge('open-gifts');
    if received_gift.gift_category = 'mystery' then
      perform public.record_daily_challenge('mystery');
    end if;
  end if;

  return jsonb_build_object(
    'kind', received_gift.kind,
    'gift_category', received_gift.gift_category,
    'amount', received_gift.amount,
    'gift_name', received_gift.gift_name,
    'gift_icon', received_gift.gift_icon,
    'reveal_name', received_gift.reveal_name,
    'reveal_icon', received_gift.reveal_icon,
    'reveal_cash', received_gift.reveal_cash,
    'opened_at', received_gift.opened_at
  );
end;
$$;

create or replace function public.toggle_wishlist(p_catalog_id text, p_pinned boolean)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  player uuid := auth.uid();
begin
  if player is null then raise exception 'Sign in to edit your wishlist'; end if;
  if not exists (select 1 from public.gift_catalog where id = p_catalog_id and active and category = 'nice') then
    raise exception 'That item cannot be pinned';
  end if;
  if p_pinned then
    if exists (select 1 from public.wishlists where user_id = player and catalog_id = p_catalog_id) then return; end if;
    perform 1 from public.profiles where id = player for update;
    if (select count(*) from public.wishlists where user_id = player) >= 3 then
      raise exception 'Wishlist is full (3 maximum)';
    end if;
    insert into public.wishlists (user_id, catalog_id) values (player, p_catalog_id);
  else
    delete from public.wishlists where user_id = player and catalog_id = p_catalog_id;
  end if;
end;
$$;

create or replace function public.set_wishlist(p_catalog_ids text[])
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  player uuid := auth.uid();
  requested_count integer := coalesce(cardinality(p_catalog_ids), 0);
begin
  if player is null then raise exception 'Sign in to edit your wishlist'; end if;
  if requested_count > 3 then raise exception 'Wishlist is full (3 maximum)'; end if;
  if requested_count <> (
    select count(distinct requested.catalog_id)
    from unnest(coalesce(p_catalog_ids, array[]::text[])) as requested(catalog_id)
  ) then
    raise exception 'Wishlist entries must be unique';
  end if;
  if exists (
    select 1
    from unnest(coalesce(p_catalog_ids, array[]::text[])) selected(id)
    left join public.gift_catalog c on c.id = selected.id and c.active and c.category = 'nice'
    where c.id is null
  ) then
    raise exception 'Wishlist can only contain available nice-list gifts';
  end if;
  perform 1 from public.profiles where id = player for update;
  delete from public.wishlists where user_id = player;
  insert into public.wishlists (user_id, catalog_id)
  select player, selected.id
  from unnest(coalesce(p_catalog_ids, array[]::text[])) selected(id);
end;
$$;

create or replace function public.get_player_wishlist(p_user_id uuid)
returns table (catalog_id text, name text, icon text, price bigint)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select c.id, c.name, c.icon, c.price
  from public.wishlists w
  join public.gift_catalog c on c.id = w.catalog_id
  where auth.uid() is not null and w.user_id = p_user_id and c.active;
$$;

create or replace function public.create_flash_drop()
returns public.flash_drops
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  player uuid := auth.uid();
  item record;
  new_drop public.flash_drops%rowtype;
begin
  if player is null then raise exception 'Sign in to open a drop'; end if;
  perform pg_advisory_xact_lock(hashtext('santas-vault-drop-limit'));
  if (select count(*) from public.flash_drops where settled_at is null and ends_at > now()) >= 3 then
    raise exception 'Three drops are already live';
  end if;
  select * into item from (values
    ('Golden Sleigh', '🛷', 1800000::bigint, 4500000::bigint),
    ('Diamond Tree', '🎄', 2500000::bigint, 6000000::bigint),
    ('North Pole Deed', '🏰', 4000000::bigint, 8500000::bigint),
    ('Golden Agbada', '👑', 1500000::bigint, 3500000::bigint)
  ) as pool(name, icon, opening_bid, buy_now)
  order by random() limit 1;
  insert into public.flash_drops (name, icon, opening_bid, current_bid, buy_now, ends_at)
  values (item.name, item.icon, item.opening_bid, item.opening_bid, item.buy_now, now() + interval '3 minutes')
  returning * into new_drop;
  return new_drop;
end;
$$;

create or replace function public.bid_flash_drop(p_drop_id uuid)
returns public.flash_drops
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  player uuid := auth.uid();
  drop_row public.flash_drops%rowtype;
  offer bigint;
  balance_now bigint;
begin
  if player is null then raise exception 'Sign in to bid'; end if;
  select * into drop_row from public.flash_drops where id = p_drop_id for update;
  if not found or drop_row.settled_at is not null or drop_row.ends_at <= now() then
    raise exception 'That drop has ended';
  end if;
  if drop_row.top_bidder_id = player then raise exception 'You are already the top bidder'; end if;
  offer := case when drop_row.top_bidder_id is null then drop_row.opening_bid else drop_row.current_bid + 250000 end;
  perform 1
  from public.wallets
  where user_id in (player, drop_row.top_bidder_id)
  order by user_id
  for update;
  select balance into balance_now from public.wallets where user_id = player;
  if balance_now is null or balance_now < offer then raise exception 'Not enough money for that bid'; end if;

  if drop_row.top_bidder_id is not null and drop_row.held_bid > 0 then
    update public.wallets
    set balance = balance + drop_row.held_bid
    where user_id = drop_row.top_bidder_id;
  end if;
  update public.wallets set balance = balance - offer where user_id = player;
  insert into public.flash_drop_bids (drop_id, bidder_id, amount) values (p_drop_id, player, offer);
  update public.flash_drops set current_bid = offer, held_bid = offer, top_bidder_id = player
  where id = p_drop_id returning * into drop_row;
  return drop_row;
end;
$$;

create or replace function public.buy_flash_drop_now(p_drop_id uuid)
returns public.flash_drops
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  player uuid := auth.uid();
  drop_row public.flash_drops%rowtype;
  balance_now bigint;
  available_balance bigint;
begin
  if player is null then raise exception 'Sign in to buy this drop'; end if;
  select * into drop_row from public.flash_drops where id = p_drop_id for update;
  if not found or drop_row.settled_at is not null or drop_row.ends_at <= now() then
    raise exception 'That drop has ended';
  end if;
  perform 1
  from public.wallets
  where user_id in (player, drop_row.top_bidder_id)
  order by user_id
  for update;
  select balance into balance_now from public.wallets where user_id = player;
  available_balance := coalesce(balance_now, 0)
    + case when drop_row.top_bidder_id = player then drop_row.held_bid else 0 end;
  if balance_now is null or available_balance < drop_row.buy_now then
    raise exception 'Not enough money for Buy Now';
  end if;
  if drop_row.top_bidder_id is not null and drop_row.held_bid > 0 then
    update public.wallets set balance = balance + drop_row.held_bid where user_id = drop_row.top_bidder_id;
  end if;
  update public.wallets
  set balance = balance - drop_row.buy_now,
      total_sent = total_sent + drop_row.buy_now
  where user_id = player;
  insert into public.player_collection (user_id, item_name, item_icon)
  values (player, drop_row.name, drop_row.icon);
  update public.flash_drops
  set settled_at = now(), winner_id = player, current_bid = drop_row.buy_now, held_bid = 0, top_bidder_id = player
  where id = p_drop_id returning * into drop_row;
  insert into public.vault_events (user_id, event_type, payload)
  values (player, 'auction', jsonb_build_object('drop_id', p_drop_id, 'result', 'buy_now'));
  return drop_row;
end;
$$;

create or replace function public.settle_flash_drop(p_drop_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  drop_row public.flash_drops%rowtype;
  winner_balance bigint;
  balance_due bigint;
  result_name text := 'no_winner';
begin
  if auth.uid() is null then raise exception 'Sign in to settle drops'; end if;
  select * into drop_row from public.flash_drops where id = p_drop_id for update;
  if not found then raise exception 'Drop not found'; end if;
  if drop_row.settled_at is not null then
    return jsonb_build_object('settled', true, 'winner_id', drop_row.winner_id, 'result', 'already_settled');
  end if;
  if drop_row.ends_at > now() then raise exception 'Drop is still live'; end if;

  if drop_row.top_bidder_id is not null then
    select balance into winner_balance from public.wallets where user_id = drop_row.top_bidder_id for update;
    balance_due := greatest(drop_row.current_bid - drop_row.held_bid, 0);
    if winner_balance is not null and winner_balance >= balance_due then
      update public.wallets
      set balance = balance - balance_due,
          total_sent = total_sent + drop_row.current_bid
      where user_id = drop_row.top_bidder_id;
      insert into public.player_collection (user_id, item_name, item_icon)
      values (drop_row.top_bidder_id, drop_row.name, drop_row.icon);
      update public.flash_drops set settled_at = now(), winner_id = drop_row.top_bidder_id, held_bid = 0
      where id = p_drop_id returning * into drop_row;
      insert into public.vault_events (user_id, event_type, payload)
      values (drop_row.top_bidder_id, 'auction', jsonb_build_object('drop_id', p_drop_id, 'result', 'won'));
      result_name := 'won';
    else
      if drop_row.held_bid > 0 then
        update public.wallets set balance = balance + drop_row.held_bid where user_id = drop_row.top_bidder_id;
      end if;
      update public.flash_drops set settled_at = now(), winner_id = null, held_bid = 0
      where id = p_drop_id returning * into drop_row;
      result_name := 'void';
    end if;
  else
    update public.flash_drops set settled_at = now() where id = p_drop_id returning * into drop_row;
  end if;
  return jsonb_build_object('settled', true, 'winner_id', drop_row.winner_id, 'result', result_name);
end;
$$;

create or replace function public.chip_in_owambe(p_amount bigint)
returns bigint
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  player uuid := auth.uid();
  fund public.owambe_fund%rowtype;
  balance_now bigint;
  total_after bigint;
begin
  if player is null then raise exception 'Sign in to chip in'; end if;
  if p_amount is null or p_amount <= 0 then raise exception 'Enter a positive amount'; end if;
  select * into fund from public.owambe_fund where id = true for update;
  if fund.total >= fund.goal then raise exception 'The owambe fund has reached its goal'; end if;
  if p_amount > fund.goal - fund.total then raise exception 'Contribution exceeds the amount remaining'; end if;
  select balance into balance_now from public.wallets where user_id = player for update;
  if balance_now is null or balance_now < p_amount then raise exception 'Insufficient balance'; end if;
  update public.wallets set balance = balance - p_amount where user_id = player;
  update public.owambe_fund set total = total + p_amount where id = true returning total into total_after;
  insert into public.owambe_contributions (user_id, amount) values (player, p_amount);
  insert into public.vault_events (user_id, event_type, payload)
  values (player, 'owambe', jsonb_build_object('amount', p_amount));
  return total_after;
end;
$$;

create or replace function public.claim_owambe_thankyou()
returns bigint
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  player uuid := auth.uid();
  fund public.owambe_fund%rowtype;
  contributed bigint;
  reward bigint;
begin
  if player is null then raise exception 'Sign in to claim'; end if;
  select * into fund from public.owambe_fund where id = true for update;
  if fund.total < fund.goal then raise exception 'The fund has not reached its goal'; end if;
  select coalesce(sum(amount), 0) into contributed from public.owambe_contributions where user_id = player;
  if contributed <= 0 then raise exception 'Only contributors can claim a thank-you'; end if;
  reward := round(contributed * 0.10)::bigint;
  insert into public.owambe_claims (user_id, amount) values (player, reward)
  on conflict (user_id) do nothing;
  if not found then raise exception 'Thank-you already claimed'; end if;
  update public.wallets set balance = balance + reward where user_id = player;
  return reward;
end;
$$;

create or replace function public.cook_jollof_pot()
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  player uuid := auth.uid();
  balance_now bigint;
begin
  if player is null then raise exception 'Sign in to cook'; end if;
  select balance into balance_now from public.wallets where user_id = player for update;
  if balance_now is null or balance_now < 500000 then raise exception 'Not enough money for ingredients'; end if;
  update public.wallets set balance = balance - 500000 where user_id = player;
  insert into public.jollof_pots (user_id) values (player)
  on conflict (user_id) do update set cooked_at = now();
  insert into public.vault_events (user_id, event_type, payload)
  values (player, 'jollof', jsonb_build_object('action', 'cooked'));
end;
$$;

create or replace function public.vote_jollof(p_pot_owner_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  player uuid := auth.uid();
begin
  if player is null then raise exception 'Sign in to vote'; end if;
  if player = p_pot_owner_id then raise exception 'You cannot vote for your own pot'; end if;
  if not exists (select 1 from public.jollof_pots where user_id = p_pot_owner_id) then
    raise exception 'That pot does not exist';
  end if;
  insert into public.jollof_votes (voter_id, pot_owner_id) values (player, p_pot_owner_id)
  on conflict (voter_id) do update set pot_owner_id = excluded.pot_owner_id, created_at = now();
end;
$$;

create or replace function public.toggle_family_member(p_member_id uuid, p_add boolean)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  player uuid := auth.uid();
begin
  if player is null then raise exception 'Sign in to manage your family circle'; end if;
  if p_member_id = player then raise exception 'You cannot add yourself'; end if;
  if not exists (select 1 from public.profiles where id = p_member_id) then raise exception 'Player not found'; end if;
  perform 1 from public.profiles where id = player for update;
  if p_add then
    if (select count(*) from public.family_members where owner_id = player) >= 8 then
      raise exception 'Family circle is full (8 maximum)';
    end if;
    insert into public.family_members (owner_id, member_id) values (player, p_member_id)
    on conflict do nothing;
  else
    delete from public.family_members where owner_id = player and member_id = p_member_id;
  end if;
end;
$$;

create or replace function public.set_my_birthday(p_birthday date)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is null then raise exception 'Sign in to set your birthday'; end if;
  if p_birthday is not null and p_birthday > current_date then raise exception 'Birthday cannot be in the future'; end if;
  update public.profiles set birthday = p_birthday where id = auth.uid();
end;
$$;

create or replace function public.invite_lodge_guest(p_guest_id uuid)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  player uuid := auth.uid();
  invite_id uuid;
begin
  if player is null then raise exception 'Sign in to invite a guest'; end if;
  if p_guest_id = player then raise exception 'You cannot invite yourself'; end if;
  perform 1 from public.profiles where id = player for update;
  if (select count(*) from public.lodge_stays where host_id = player) >= 4 then
    raise exception 'Your lodge is full (4 guests maximum)';
  end if;
  insert into public.lodge_invites (host_id, guest_id) values (player, p_guest_id)
  returning id into invite_id;
  return invite_id;
end;
$$;

create or replace function public.accept_lodge_invite(p_invite_id uuid, p_room text)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  player uuid := auth.uid();
  invitation public.lodge_invites%rowtype;
  stay_id uuid;
begin
  if player is null then raise exception 'Sign in to accept an invite'; end if;
  select * into invitation from public.lodge_invites where id = p_invite_id and guest_id = player for update;
  if not found then raise exception 'Invite not found'; end if;
  if p_room not in ('🛋️ Parlour', '🌇 Balcony', '🍲 Kitchen', '🛏️ Guest room') then
    raise exception 'Choose a valid room';
  end if;
  if exists (select 1 from public.lodge_stays where guest_id = player) then
    raise exception 'You are already staying with someone';
  end if;
  perform 1 from public.profiles where id = invitation.host_id for update;
  if (select count(*) from public.lodge_stays where host_id = invitation.host_id) >= 4 then
    raise exception 'That lodge is full';
  end if;
  insert into public.lodge_stays (host_id, guest_id, room) values (invitation.host_id, player, p_room)
  returning id into stay_id;
  delete from public.lodge_invites where id = p_invite_id;
  insert into public.gifts (
    sender_id, sender_name_snapshot, recipient_id, catalog_id, kind, gift_category,
    gift_name, gift_icon, amount, note, wrapping_paper, anonymous
  ) values (
    invitation.host_id,
    (select username from public.profiles where id = invitation.host_id),
    player, 'mystery-box', 'gift', 'mystery', 'Mystery box', '📦', 300000,
    'Welcome to the party! Here is your first mystery box.', 'Jollof party', false
  );
  return stay_id;
end;
$$;

create or replace function public.feed_lodge_guest(p_stay_id uuid, p_food text)
returns public.lodge_stays
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  player uuid := auth.uid();
  stay public.lodge_stays%rowtype;
  cost bigint;
  hunger_gain integer;
  satisfaction_gain integer;
  balance_now bigint;
begin
  if player is null then raise exception 'Sign in to feed your guest'; end if;
  select * into stay from public.lodge_stays where id = p_stay_id and host_id = player for update;
  if not found then raise exception 'Lodge stay not found'; end if;
  if p_food = 'puff-puff' then cost := 5000; hunger_gain := 15; satisfaction_gain := 8;
  elsif p_food = 'jollof' then cost := 100000; hunger_gain := 50; satisfaction_gain := 25;
  elsif p_food = 'turkey' then cost := 150000; hunger_gain := 70; satisfaction_gain := 35;
  else raise exception 'Choose a valid meal'; end if;
  select balance into balance_now from public.wallets where user_id = player for update;
  if balance_now < cost then raise exception 'Not enough money for that food'; end if;
  update public.wallets set balance = balance - cost where user_id = player;
  update public.lodge_stays set
    hunger = greatest(0, hunger - hunger_gain),
    satisfaction = least(100, satisfaction + satisfaction_gain),
    updated_at = now()
  where id = p_stay_id returning * into stay;
  return stay;
end;
$$;

create or replace function public.visit_lodge_stay(p_stay_id uuid)
returns public.lodge_stays
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  player uuid := auth.uid();
  stay public.lodge_stays%rowtype;
begin
  if player is null then raise exception 'Sign in to visit'; end if;
  select * into stay from public.lodge_stays
  where id = p_stay_id and (host_id = player or guest_id = player) for update;
  if not found then raise exception 'Lodge stay not found'; end if;
  if stay.last_visit_at is not null and stay.last_visit_at > now() - interval '10 minutes' then
    raise exception 'You just visited. Give it 10 minutes';
  end if;
  update public.lodge_stays set satisfaction = least(100, satisfaction + 5), last_visit_at = now(), updated_at = now()
  where id = p_stay_id returning * into stay;
  return stay;
end;
$$;

create or replace function public.end_lodge_stay(p_stay_id uuid)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is null then raise exception 'Sign in to leave a lodge'; end if;
  delete from public.lodge_stays
  where id = p_stay_id and (host_id = auth.uid() or guest_id = auth.uid());
  if not found then raise exception 'Lodge stay not found'; end if;
end;
$$;

create or replace function public.can_chat_with(p_other_id uuid)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select auth.uid() is not null and (
    exists (select 1 from public.family_members where owner_id = auth.uid() and member_id = p_other_id)
    or exists (select 1 from public.family_members where owner_id = p_other_id and member_id = auth.uid())
    or exists (
      select 1 from public.lodge_stays
      where (host_id = auth.uid() and guest_id = p_other_id)
         or (guest_id = auth.uid() and host_id = p_other_id)
    )
  );
$$;

create or replace function public.send_chat_message(p_recipient_id uuid, p_message text)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  message_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in to chat'; end if;
  if not public.can_chat_with(p_recipient_id) then raise exception 'Chat is available to family and lodge guests'; end if;
  if length(trim(coalesce(p_message, ''))) not between 1 and 200 then raise exception 'Message must be 1–200 characters'; end if;
  insert into public.chat_messages (sender_id, recipient_id, message)
  values (auth.uid(), p_recipient_id, trim(p_message))
  returning id into message_id;
  return message_id;
end;
$$;

create or replace function public.get_chat_messages(p_partner_id uuid)
returns table (id uuid, sender_id uuid, recipient_id uuid, message text, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = pg_catalog, public
as $$
begin
  if auth.uid() is null or not public.can_chat_with(p_partner_id) then
    raise exception 'Chat is available to family and lodge guests';
  end if;
  return query
  select m.id, m.sender_id, m.recipient_id, m.message, m.created_at
  from public.chat_messages m
  where (m.sender_id = auth.uid() and m.recipient_id = p_partner_id)
     or (m.sender_id = p_partner_id and m.recipient_id = auth.uid())
  order by m.created_at desc
  limit 50;
end;
$$;

create or replace function public.settle_coal_pot()
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  settlement public.coal_settlement%rowtype;
  winner uuid;
  pot bigint;
begin
  if auth.uid() is null then raise exception 'Sign in to settle the coal pot'; end if;
  if now() < timestamptz '2026-12-26 23:59:00+01' then raise exception 'The coal pot is still open'; end if;
  select * into settlement from public.coal_settlement where id = true for update;
  if settlement.settled_at is not null then
    return jsonb_build_object('settled', true, 'winner_id', settlement.winner_id, 'amount', settlement.amount);
  end if;
  select coalesce(sum(amount), 0) into pot from public.coal_contributions;
  select w.user_id into winner
  from public.wallets w
  where w.naughty > 0
  order by w.naughty desc, w.user_id
  limit 1;
  if pot > 0 and winner is not null then
    update public.wallets set balance = balance + pot where user_id = winner;
    insert into public.player_collection (user_id, item_name, item_icon)
    values (winner, 'Coal pot', '🪙');
    insert into public.vault_events (user_id, event_type, payload)
    values (winner, 'coal', jsonb_build_object('amount', pot));
  end if;
  update public.coal_settlement
  set settled_at = now(), winner_id = winner, amount = pot
  where id = true;
  return jsonb_build_object('settled', true, 'winner_id', winner, 'amount', pot);
end;
$$;

alter table public.profiles enable row level security;
alter table public.wallets enable row level security;
alter table public.gift_catalog enable row level security;
alter table public.gifts enable row level security;
alter table public.vault_events enable row level security;
alter table public.wishlists enable row level security;
alter table public.player_collection enable row level security;
alter table public.player_pranks enable row level security;
alter table public.flash_drops enable row level security;
alter table public.flash_drop_bids enable row level security;
alter table public.owambe_fund enable row level security;
alter table public.owambe_contributions enable row level security;
alter table public.owambe_claims enable row level security;
alter table public.jollof_pots enable row level security;
alter table public.jollof_votes enable row level security;
alter table public.family_members enable row level security;
alter table public.lodge_invites enable row level security;
alter table public.lodge_stays enable row level security;
alter table public.chat_messages enable row level security;
alter table public.coal_contributions enable row level security;
alter table public.coal_settlement enable row level security;
alter table public.daily_challenges enable row level security;

drop policy if exists "Authenticated users can read profiles" on public.profiles;
create policy "Authenticated users can read profiles" on public.profiles
  for select to authenticated using (true);
drop policy if exists "Users can read own wallet" on public.wallets;
create policy "Users can read own wallet" on public.wallets
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "Authenticated users can read active catalog" on public.gift_catalog;
create policy "Authenticated users can read active catalog" on public.gift_catalog
  for select to authenticated using (active);
drop policy if exists "Participants can read gifts" on public.gifts;
create policy "Participants can read gifts" on public.gifts
  for select to authenticated using (sender_id = auth.uid() or recipient_id = auth.uid());
drop policy if exists "Users can read own vault events" on public.vault_events;
create policy "Users can read own vault events" on public.vault_events
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "Users can read own wishlist" on public.wishlists;
create policy "Users can read own wishlist" on public.wishlists
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "Authenticated users can read wishlists" on public.wishlists;
create policy "Authenticated users can read wishlists" on public.wishlists
  for select to authenticated using (true);
drop policy if exists "Users can read own collection" on public.player_collection;
create policy "Users can read own collection" on public.player_collection
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "Users can read own pranks" on public.player_pranks;
create policy "Users can read own pranks" on public.player_pranks
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "Authenticated users can read flash drops" on public.flash_drops;
create policy "Authenticated users can read flash drops" on public.flash_drops
  for select to authenticated using (true);
drop policy if exists "Authenticated users can read drop bids" on public.flash_drop_bids;
create policy "Authenticated users can read drop bids" on public.flash_drop_bids
  for select to authenticated using (true);
drop policy if exists "Authenticated users can read owambe fund" on public.owambe_fund;
create policy "Authenticated users can read owambe fund" on public.owambe_fund
  for select to authenticated using (true);
drop policy if exists "Authenticated users can read owambe contributions" on public.owambe_contributions;
create policy "Authenticated users can read owambe contributions" on public.owambe_contributions
  for select to authenticated using (true);
drop policy if exists "Users can read own owambe claim" on public.owambe_claims;
create policy "Users can read own owambe claim" on public.owambe_claims
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "Authenticated users can read jollof pots" on public.jollof_pots;
create policy "Authenticated users can read jollof pots" on public.jollof_pots
  for select to authenticated using (true);
drop policy if exists "Authenticated users can read jollof votes" on public.jollof_votes;
create policy "Authenticated users can read jollof votes" on public.jollof_votes
  for select to authenticated using (true);
drop policy if exists "Users can read own family circle" on public.family_members;
create policy "Users can read own family circle" on public.family_members
  for select to authenticated using (owner_id = auth.uid() or member_id = auth.uid());
drop policy if exists "Users can read invites" on public.lodge_invites;
create policy "Users can read invites" on public.lodge_invites
  for select to authenticated using (host_id = auth.uid() or guest_id = auth.uid());
drop policy if exists "Users can read stays" on public.lodge_stays;
create policy "Users can read stays" on public.lodge_stays
  for select to authenticated using (host_id = auth.uid() or guest_id = auth.uid());
drop policy if exists "Chat participants can read messages" on public.chat_messages;
create policy "Chat participants can read messages" on public.chat_messages
  for select to authenticated using (sender_id = auth.uid() or recipient_id = auth.uid());
drop policy if exists "Authenticated users can read coal contributions" on public.coal_contributions;
create policy "Authenticated users can read coal contributions" on public.coal_contributions
  for select to authenticated using (true);
drop policy if exists "Authenticated users can read coal settlement" on public.coal_settlement;
create policy "Authenticated users can read coal settlement" on public.coal_settlement
  for select to authenticated using (true);
drop policy if exists "Users can read own daily challenges" on public.daily_challenges;
create policy "Users can read own daily challenges" on public.daily_challenges
  for select to authenticated using (user_id = auth.uid());

revoke all on public.wishlists, public.player_collection, public.player_pranks,
  public.flash_drops, public.flash_drop_bids, public.owambe_fund,
  public.owambe_contributions, public.owambe_claims, public.jollof_pots,
  public.jollof_votes, public.family_members, public.lodge_invites,
  public.lodge_stays, public.chat_messages, public.coal_contributions,
  public.coal_settlement, public.daily_challenges from anon, authenticated;
grant select on public.wishlists, public.player_collection, public.player_pranks,
  public.flash_drops, public.flash_drop_bids, public.owambe_fund,
  public.owambe_contributions, public.owambe_claims, public.jollof_pots,
  public.jollof_votes, public.family_members, public.lodge_invites,
  public.lodge_stays, public.chat_messages, public.coal_contributions,
  public.coal_settlement, public.daily_challenges to authenticated;

create or replace function public.record_daily_challenge(p_key text, p_increment integer default 1)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  player uuid := auth.uid();
  max_progress integer;
begin
  if player is null or p_increment < 1 then return; end if;
  max_progress := case p_key
    when 'spin' then 1
    when 'mystery' then 1
    when 'open-gifts' then 2
    else null
  end;
  if max_progress is null then raise exception 'Unknown daily challenge'; end if;
  insert into public.daily_challenges (user_id, challenge_day, challenge_key, progress)
  values (player, current_date, p_key, least(p_increment, max_progress))
  on conflict (user_id, challenge_day, challenge_key)
  do update set progress = least(public.daily_challenges.progress + excluded.progress, max_progress);
end;
$$;

create or replace function public.get_daily_challenges()
returns table (challenge_key text, progress integer, target integer, reward bigint, claimed_at timestamptz)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select definitions.challenge_key, coalesce(d.progress, 0), definitions.target, definitions.reward, d.claimed_at
  from (values
    ('spin'::text, 1, 30000::bigint),
    ('mystery'::text, 1, 75000::bigint),
    ('open-gifts'::text, 2, 50000::bigint)
  ) as definitions(challenge_key, target, reward)
  left join public.daily_challenges d
    on d.challenge_key = definitions.challenge_key
   and d.user_id = auth.uid()
   and d.challenge_day = current_date
  where auth.uid() is not null
  order by definitions.challenge_key;
$$;

create or replace function public.claim_daily_challenge(p_key text)
returns bigint
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  player uuid := auth.uid();
  target_progress integer;
  reward_amount bigint;
  challenge public.daily_challenges%rowtype;
begin
  if player is null then raise exception 'Sign in to claim a challenge'; end if;
  select definitions.target, definitions.reward
  into target_progress, reward_amount
  from (values
    ('spin'::text, 1, 30000::bigint),
    ('mystery'::text, 1, 75000::bigint),
    ('open-gifts'::text, 2, 50000::bigint)
  ) as definitions(challenge_key, target, reward)
  where definitions.challenge_key = p_key;
  if not found then raise exception 'Unknown daily challenge'; end if;
  perform 1 from public.wallets where user_id = player for update;
  if not found then raise exception 'Wallet not found'; end if;
  select * into challenge from public.daily_challenges
  where user_id = player and challenge_day = current_date and challenge_key = p_key
  for update;
  if not found or challenge.progress < target_progress then raise exception 'Challenge is not complete yet'; end if;
  if challenge.claimed_at is not null then raise exception 'Challenge reward already claimed'; end if;
  update public.daily_challenges set claimed_at = now()
  where user_id = player and challenge_day = current_date and challenge_key = p_key;
  update public.wallets set balance = balance + reward_amount where user_id = player;
  return reward_amount;
end;
$$;

create or replace function public.get_recent_gift_activity()
returns table (
  activity_id uuid,
  sender_name text,
  recipient_name text,
  gift_name text,
  gift_icon text,
  kind text,
  amount bigint,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = pg_catalog, public
as $$
  select g.id,
         case when g.anonymous then 'Secret Santa'
              else coalesce(g.sender_name_snapshot, sender.username, 'Santa') end,
         recipient.username,
         g.gift_name,
         g.gift_icon,
         g.kind,
         g.amount,
         g.created_at
  from public.gifts g
  left join public.profiles sender on sender.id = g.sender_id
  join public.profiles recipient on recipient.id = g.recipient_id
  where auth.uid() is not null
  order by g.created_at desc
  limit 10;
$$;

revoke execute on function public.record_daily_challenge(text, integer) from public, anon, authenticated;
revoke execute on function public.get_daily_challenges() from public, anon;
revoke execute on function public.claim_daily_challenge(text) from public, anon;
revoke execute on function public.toggle_wishlist(text, boolean) from public, anon;
revoke execute on function public.set_wishlist(text[]) from public, anon;
revoke execute on function public.get_player_wishlist(uuid) from public, anon;
revoke execute on function public.create_flash_drop() from public, anon;
revoke execute on function public.bid_flash_drop(uuid) from public, anon;
revoke execute on function public.buy_flash_drop_now(uuid) from public, anon;
revoke execute on function public.settle_flash_drop(uuid) from public, anon;
revoke execute on function public.chip_in_owambe(bigint) from public, anon;
revoke execute on function public.claim_owambe_thankyou() from public, anon;
revoke execute on function public.cook_jollof_pot() from public, anon;
revoke execute on function public.vote_jollof(uuid) from public, anon;
revoke execute on function public.toggle_family_member(uuid, boolean) from public, anon;
revoke execute on function public.set_my_birthday(date) from public, anon;
revoke execute on function public.invite_lodge_guest(uuid) from public, anon;
revoke execute on function public.accept_lodge_invite(uuid, text) from public, anon;
revoke execute on function public.feed_lodge_guest(uuid, text) from public, anon;
revoke execute on function public.visit_lodge_stay(uuid) from public, anon;
revoke execute on function public.end_lodge_stay(uuid) from public, anon;
revoke execute on function public.can_chat_with(uuid) from public, anon, authenticated;
revoke execute on function public.send_chat_message(uuid, text) from public, anon;
revoke execute on function public.get_chat_messages(uuid) from public, anon;
revoke execute on function public.settle_coal_pot() from public, anon;
revoke execute on function public.get_my_gifts() from public, anon;
revoke execute on function public.open_received_gift(uuid) from public, anon;
revoke execute on function public.send_gift(text, text, text, text, boolean) from public, anon;
revoke execute on function public.send_money(text, bigint, text, text, boolean) from public, anon;
revoke execute on function public.get_recent_gift_activity() from public, anon;

grant execute on function public.get_daily_challenges() to authenticated;
grant execute on function public.claim_daily_challenge(text) to authenticated;
grant execute on function public.toggle_wishlist(text, boolean) to authenticated;
grant execute on function public.set_wishlist(text[]) to authenticated;
grant execute on function public.get_player_wishlist(uuid) to authenticated;
grant execute on function public.create_flash_drop() to authenticated;
grant execute on function public.bid_flash_drop(uuid) to authenticated;
grant execute on function public.buy_flash_drop_now(uuid) to authenticated;
grant execute on function public.settle_flash_drop(uuid) to authenticated;
grant execute on function public.chip_in_owambe(bigint) to authenticated;
grant execute on function public.claim_owambe_thankyou() to authenticated;
grant execute on function public.cook_jollof_pot() to authenticated;
grant execute on function public.vote_jollof(uuid) to authenticated;
grant execute on function public.toggle_family_member(uuid, boolean) to authenticated;
grant execute on function public.set_my_birthday(date) to authenticated;
grant execute on function public.invite_lodge_guest(uuid) to authenticated;
grant execute on function public.accept_lodge_invite(uuid, text) to authenticated;
grant execute on function public.feed_lodge_guest(uuid, text) to authenticated;
grant execute on function public.visit_lodge_stay(uuid) to authenticated;
grant execute on function public.end_lodge_stay(uuid) to authenticated;
grant execute on function public.send_chat_message(uuid, text) to authenticated;
grant execute on function public.get_chat_messages(uuid) to authenticated;
grant execute on function public.settle_coal_pot() to authenticated;
grant execute on function public.get_my_gifts() to authenticated;
grant execute on function public.open_received_gift(uuid) to authenticated;
grant execute on function public.send_gift(text, text, text, text, boolean) to authenticated;
grant execute on function public.send_money(text, bigint, text, text, boolean) to authenticated;
grant execute on function public.spin_bonus_wheel() to authenticated;
grant execute on function public.get_vault_leaderboard() to authenticated;
grant execute on function public.get_recent_gift_activity() to authenticated;
grant execute on function public.get_recent_wheel_spins() to authenticated;

revoke select on public.profiles from authenticated;
grant select (id, username, avatar) on public.profiles to authenticated;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'gifts', 'wheel_spins', 'vault_events', 'flash_drops', 'owambe_fund',
    'jollof_pots', 'jollof_votes', 'family_members', 'lodge_invites', 'lodge_stays', 'chat_messages',
    'coal_settlement'
  ] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = table_name
    ) then
      execute format('alter publication supabase_realtime add table public.%I', table_name);
    end if;
  end loop;
end;
$$;
