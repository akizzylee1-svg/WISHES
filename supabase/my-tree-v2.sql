-- My Tree upgrades: design extras, anonymous, wrapped/open, replies, leaderboard.
alter table public.trees add column if not exists bg text not null default 'night';
alter table public.trees add column if not exists snow boolean not null default true;
alter table public.trees add column if not exists garland boolean not null default true;
alter table public.trees add column if not exists banner text not null default '';
alter table public.tree_notes add column if not exists anon boolean not null default false;
alter table public.tree_notes add column if not exists opened boolean not null default false;
alter table public.tree_notes add column if not exists reply text not null default '';

create or replace function public.save_tree(p_style text,p_lights text,p_topper text,p_ornaments int,p_message text,
  p_bg text default 'night',p_snow boolean default true,p_garland boolean default true,p_banner text default '')
returns jsonb language plpgsql security definer set search_path=public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  insert into public.trees(player_id,style,lights,topper,ornaments,message,bg,snow,garland,banner)
  values(auth.uid(),coalesce(p_style,'green'),coalesce(p_lights,'warm'),coalesce(p_topper,'⭐'),
    greatest(0,least(40,coalesce(p_ornaments,18))),left(coalesce(p_message,''),160),
    coalesce(p_bg,'night'),coalesce(p_snow,true),coalesce(p_garland,true),left(coalesce(p_banner,''),40))
  on conflict(player_id) do update set style=excluded.style,lights=excluded.lights,topper=excluded.topper,
    ornaments=excluded.ornaments,message=excluded.message,bg=excluded.bg,snow=excluded.snow,
    garland=excluded.garland,banner=excluded.banner,updated_at=now();
  return jsonb_build_object('ok',true);
end; $$;

create or replace function public.get_tree(p_username text)
returns jsonb language plpgsql security definer set search_path=public as $$
declare prof record; tr record;
begin
  select id,username,avatar into prof from public.profiles where lower(username)=lower(p_username);
  if prof.id is null then raise exception 'Tree owner no dey vault yet.'; end if;
  select * into tr from public.trees where player_id=prof.id;
  return jsonb_build_object('owner_id',prof.id,'username',prof.username,'avatar',prof.avatar,
    'style',coalesce(tr.style,'green'),'lights',coalesce(tr.lights,'warm'),'topper',coalesce(tr.topper,'⭐'),
    'ornaments',coalesce(tr.ornaments,18),'message',coalesce(tr.message,'Merry Christmas! Drop something for my tree 🎄'),
    'bg',coalesce(tr.bg,'night'),'snow',coalesce(tr.snow,true),'garland',coalesce(tr.garland,true),'banner',coalesce(tr.banner,''),
    'notes',coalesce((select jsonb_agg(jsonb_build_object('id',id,'sender',case when anon then 'Secret Gifter 🕵️' else sender_name end,
      'kind',kind,'body',body,'amount',amount,'opened',opened,'reply',reply,'created_at',created_at) order by created_at desc)
      from (select * from public.tree_notes where owner_id=prof.id order by created_at desc limit 40) n),'[]'::jsonb));
end; $$;

create or replace function public.send_tree_note(p_username text,p_sender_name text,p_kind text,p_body text,p_amount bigint default 0,p_anon boolean default false)
returns jsonb language plpgsql security definer set search_path=public as $$
declare prof record; sname text;
begin
  select id,username into prof from public.profiles where lower(username)=lower(p_username);
  if prof.id is null then raise exception 'Tree owner no dey vault yet.'; end if;
  if auth.uid() is not null then select username into sname from public.profiles where id=auth.uid(); end if;
  sname:=coalesce(nullif(trim(sname),''),nullif(trim(p_sender_name),''),'Anonymous');
  if length(trim(coalesce(p_body,'')))=0 and coalesce(p_kind,'message')='message' then raise exception 'Write small message first.'; end if;
  if (select count(*) from public.tree_notes where owner_id=prof.id and created_at>now()-interval '1 day')>=300 then
    raise exception 'Tree don full today, try tomorrow.'; end if;
  insert into public.tree_notes(owner_id,sender_id,sender_name,kind,body,amount,anon)
  values(prof.id,auth.uid(),left(sname,30),coalesce(nullif(p_kind,''),'message'),left(coalesce(p_body,''),240),
    greatest(0,coalesce(p_amount,0)),coalesce(p_anon,false));
  return jsonb_build_object('ok',true);
end; $$;

create or replace function public.open_tree_note(p_id bigint)
returns jsonb language plpgsql security definer set search_path=public as $$
begin
  update public.tree_notes set opened=true where id=p_id and owner_id=auth.uid();
  if not found then raise exception 'No be your tree gift be that.'; end if;
  return jsonb_build_object('ok',true);
end; $$;

create or replace function public.reply_tree_note(p_id bigint,p_reply text)
returns jsonb language plpgsql security definer set search_path=public as $$
begin
  update public.tree_notes set reply=left(coalesce(p_reply,''),200) where id=p_id and owner_id=auth.uid();
  if not found then raise exception 'No be your tree message be that.'; end if;
  return jsonb_build_object('ok',true);
end; $$;

create or replace function public.tree_leaderboard()
returns jsonb language sql security definer set search_path=public as $$
  select coalesce(jsonb_agg(x order by x.total desc),'[]'::jsonb) from (
    select p.username, count(n.id)::int as drops, coalesce(sum(n.amount),0)::bigint as total
    from public.profiles p left join public.tree_notes n on n.owner_id=p.id
    group by p.username having count(n.id)>0 order by total desc, drops desc limit 20) x;
$$;

revoke all on function public.save_tree(text,text,text,int,text,text,boolean,boolean,text) from public,anon;
grant execute on function public.save_tree(text,text,text,int,text,text,boolean,boolean,text) to authenticated;
grant execute on function public.get_tree(text) to anon,authenticated;
grant execute on function public.send_tree_note(text,text,text,text,bigint,boolean) to anon,authenticated;
revoke all on function public.open_tree_note(bigint) from public,anon;
grant execute on function public.open_tree_note(bigint) to authenticated;
revoke all on function public.reply_tree_note(bigint,text) from public,anon;
grant execute on function public.reply_tree_note(bigint,text) to authenticated;
grant execute on function public.tree_leaderboard() to anon,authenticated;
