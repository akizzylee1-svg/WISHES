-- New Year Vault: design your own Christmas tree, share link, receive gifts/money/messages.
create table if not exists public.trees(
  player_id uuid primary key references public.profiles(id) on delete cascade,
  style text not null default 'green', lights text not null default 'warm',
  topper text not null default '⭐', ornaments int not null default 18,
  message text not null default 'Merry Christmas! Drop something for my tree 🎄',
  updated_at timestamptz not null default now());
create table if not exists public.tree_notes(
  id bigint generated always as identity primary key,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  sender_id uuid references public.profiles(id) on delete set null,
  sender_name text not null, kind text not null default 'message',
  body text not null default '', amount bigint not null default 0,
  created_at timestamptz not null default now());
alter table public.trees enable row level security;
alter table public.tree_notes enable row level security;

create or replace function public.save_tree(p_style text,p_lights text,p_topper text,p_ornaments int,p_message text)
returns jsonb language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  insert into public.trees(player_id,style,lights,topper,ornaments,message)
  values(auth.uid(),coalesce(p_style,'green'),coalesce(p_lights,'warm'),coalesce(p_topper,'⭐'),
         greatest(0,least(40,coalesce(p_ornaments,18))),left(coalesce(p_message,''),160))
  on conflict(player_id) do update set style=excluded.style,lights=excluded.lights,
    topper=excluded.topper,ornaments=excluded.ornaments,message=excluded.message,updated_at=now();
  return jsonb_build_object('ok',true);
end; $$;

create or replace function public.get_tree(p_username text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare prof record; tr record;
begin
  select id,username,avatar into prof from public.profiles where lower(username)=lower(p_username);
  if prof.id is null then raise exception 'Tree owner no dey vault yet.'; end if;
  select * into tr from public.trees where player_id=prof.id;
  return jsonb_build_object(
    'owner_id',prof.id,'username',prof.username,'avatar',prof.avatar,
    'style',coalesce(tr.style,'green'),'lights',coalesce(tr.lights,'warm'),
    'topper',coalesce(tr.topper,'⭐'),'ornaments',coalesce(tr.ornaments,18),
    'message',coalesce(tr.message,'Merry Christmas! Drop something for my tree 🎄'),
    'notes',coalesce((select jsonb_agg(jsonb_build_object('sender',sender_name,'kind',kind,'body',body,'amount',amount,'created_at',created_at) order by created_at desc)
      from (select * from public.tree_notes where owner_id=prof.id order by created_at desc limit 30) n),'[]'::jsonb));
end; $$;

create or replace function public.send_tree_note(p_username text,p_sender_name text,p_kind text,p_body text,p_amount bigint default 0)
returns jsonb language plpgsql security definer set search_path=public as $$
declare prof record; sname text;
begin
  select id,username into prof from public.profiles where lower(username)=lower(p_username);
  if prof.id is null then raise exception 'Tree owner no dey vault yet.'; end if;
  if auth.uid() is not null then
    select username into sname from public.profiles where id=auth.uid();
  end if;
  sname:=coalesce(nullif(trim(sname),''),nullif(trim(p_sender_name),''),'Anonymous');
  if length(trim(coalesce(p_body,'')))=0 and coalesce(p_kind,'message')='message' then
    raise exception 'Write small message first.';
  end if;
  if (select count(*) from public.tree_notes where owner_id=prof.id and created_at>now()-interval '1 day')>=300 then
    raise exception 'Tree don full today, try tomorrow.';
  end if;
  insert into public.tree_notes(owner_id,sender_id,sender_name,kind,body,amount)
  values(prof.id,auth.uid(),left(sname,30),coalesce(nullif(p_kind,''),'message'),left(coalesce(p_body,''),240),greatest(0,coalesce(p_amount,0)));
  return jsonb_build_object('ok',true);
end; $$;

revoke all on function public.save_tree(text,text,text,int,text) from public,anon;
grant execute on function public.save_tree(text,text,text,int,text) to authenticated;
grant execute on function public.get_tree(text) to anon,authenticated;
grant execute on function public.send_tree_note(text,text,text,text,bigint) to anon,authenticated;
