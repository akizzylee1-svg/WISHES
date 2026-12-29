create table if not exists public.friendships(
 requester uuid references public.profiles(id) on delete cascade,
 addressee uuid references public.profiles(id) on delete cascade,
 status text not null default 'pending' check(status in('pending','accepted','declined')),
 created_at timestamptz default now(), primary key(requester,addressee));
alter table public.friendships enable row level security;

create or replace function public.send_friend_request(p_username text)
returns text language plpgsql security definer set search_path=public as $$
declare opp uuid; st text;
begin
 if auth.uid() is null then raise exception 'Sign in first.'; end if;
 select id into opp from profiles where lower(username)=lower(trim(p_username));
 if opp is null then raise exception 'That player no dey vault.'; end if;
 if opp=auth.uid() then raise exception 'You no fit add yourself.'; end if;
 select status into st from friendships where (requester=auth.uid() and addressee=opp) or (requester=opp and addressee=auth.uid());
 if st='accepted' then return 'already friends'; end if;
 if st='pending' then return 'request already pending'; end if;
 insert into friendships(requester,addressee) values(auth.uid(),opp)
 on conflict(requester,addressee) do update set status='pending',created_at=now();
 return 'sent';
end; $$;

create or replace function public.respond_friend_request(p_username text,p_accept boolean)
returns text language plpgsql security definer set search_path=public as $$
declare opp uuid;
begin
 select id into opp from profiles where lower(username)=lower(trim(p_username));
 update friendships set status=case when p_accept then 'accepted' else 'declined' end
 where requester=opp and addressee=auth.uid() and status='pending';
 if not found then raise exception 'No pending request from that player.'; end if;
 return case when p_accept then 'accepted' else 'declined' end;
end; $$;

create or replace function public.list_friends()
returns jsonb language plpgsql security definer set search_path=public as $$
begin
 if auth.uid() is null then raise exception 'Sign in first.'; end if;
 return coalesce((select jsonb_agg(row_to_json(t)) from (
  select p.username,p.avatar,f.status,(f.requester=auth.uid()) outgoing
  from friendships f join profiles p on p.id=case when f.requester=auth.uid() then f.addressee else f.requester end
  where (f.requester=auth.uid() or f.addressee=auth.uid()) and f.status in('pending','accepted')
  order by f.status desc,f.created_at desc) t),'[]'::jsonb);
end; $$;

revoke all on function public.send_friend_request(text) from public,anon;
revoke all on function public.respond_friend_request(text,boolean) from public,anon;
revoke all on function public.list_friends() from public,anon;
grant execute on function public.send_friend_request(text) to authenticated;
grant execute on function public.respond_friend_request(text,boolean) to authenticated;
grant execute on function public.list_friends() to authenticated;
