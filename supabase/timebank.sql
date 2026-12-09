-- NEXUS Time Bank — Supabase SQL setup
-- Run the whole script in Supabase SQL Editor.
-- Workspace key is a bearer secret. Anyone who knows it can read/change that workspace's bank.
-- Do not use this no-login setup for sensitive information.

create extension if not exists pgcrypto;

create table if not exists public.nexus_timebank_entries (
  id uuid primary key default gen_random_uuid(),
  workspace_key text not null,
  event_date date not null,
  kind text not null check (kind in ('earn','spend')),
  minutes integer not null check (minutes = 30),
  created_at timestamptz not null default now()
);

create unique index if not exists nexus_one_earn_per_day
  on public.nexus_timebank_entries (workspace_key, event_date)
  where kind = 'earn';

create index if not exists nexus_timebank_workspace_date_idx
  on public.nexus_timebank_entries (workspace_key, event_date desc, created_at desc);

alter table public.nexus_timebank_entries enable row level security;
revoke all on public.nexus_timebank_entries from anon, authenticated;

create or replace function public.nexus_timebank_state(p_workspace_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_balance integer;
  v_entries jsonb;
begin
  if p_workspace_key is null or length(p_workspace_key) < 24 then
    raise exception 'Invalid workspace key';
  end if;
  select coalesce(sum(case when kind='earn' then minutes else -minutes end),0)
    into v_balance
    from public.nexus_timebank_entries where workspace_key=p_workspace_key;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',id,'event_date',event_date,'kind',kind,'minutes',minutes,'created_at',created_at
  ) order by event_date desc,created_at desc),'[]'::jsonb)
    into v_entries
    from (select * from public.nexus_timebank_entries
          where workspace_key=p_workspace_key
          order by event_date desc,created_at desc limit 50) s;
  return jsonb_build_object('balance_minutes',v_balance,'entries',v_entries);
end;
$$;

create or replace function public.nexus_timebank_earn(p_workspace_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'Europe/Stockholm')::date;
  v_result jsonb;
begin
  if p_workspace_key is null or length(p_workspace_key) < 24 then raise exception 'Invalid workspace key'; end if;
  if extract(isodow from v_today) <> 3 then raise exception 'Earning time is only available on Wednesdays'; end if;
  insert into public.nexus_timebank_entries(workspace_key,event_date,kind,minutes)
  values(p_workspace_key,v_today,'earn',30)
  on conflict do nothing;
  if not found then raise exception 'already_registered'; end if;
  v_result := public.nexus_timebank_state(p_workspace_key);
  return v_result;
end;
$$;

create or replace function public.nexus_timebank_spend(p_workspace_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_balance integer;
begin
  if p_workspace_key is null or length(p_workspace_key) < 24 then raise exception 'Invalid workspace key'; end if;
  perform pg_advisory_xact_lock(hashtext(p_workspace_key));
  select coalesce(sum(case when kind='earn' then minutes else -minutes end),0)
    into v_balance from public.nexus_timebank_entries where workspace_key=p_workspace_key;
  if v_balance < 30 then raise exception 'Not enough time in the bank'; end if;
  insert into public.nexus_timebank_entries(workspace_key,event_date,kind,minutes)
  values(p_workspace_key,(now() at time zone 'Europe/Stockholm')::date,'spend',30);
  return public.nexus_timebank_state(p_workspace_key);
end;
$$;

revoke all on function public.nexus_timebank_state(text) from public;
revoke all on function public.nexus_timebank_earn(text) from public;
create or replace function public.nexus_timebank_reset(p_workspace_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
begin
  if p_workspace_key is null or length(p_workspace_key) < 24 then
    raise exception 'Invalid workspace key';
  end if;
  delete from public.nexus_timebank_entries where workspace_key = p_workspace_key;
  return public.nexus_timebank_state(p_workspace_key);
end;
$function$;

revoke all on function public.nexus_timebank_spend(text) from public;
revoke all on function public.nexus_timebank_reset(text) from public;
grant execute on function public.nexus_timebank_state(text) to anon, authenticated;
grant execute on function public.nexus_timebank_earn(text) to anon, authenticated;
grant execute on function public.nexus_timebank_spend(text) to anon, authenticated;
grant execute on function public.nexus_timebank_reset(text) to anon, authenticated;

-- Remove one selected registration from the current workspace.
create or replace function public.nexus_timebank_delete_entry(p_workspace_key text, p_entry_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
begin
  if p_workspace_key is null or length(p_workspace_key) < 24 then
    raise exception 'Invalid workspace key';
  end if;
  delete from public.nexus_timebank_entries
    where workspace_key = p_workspace_key and id = p_entry_id;
  if not found then
    raise exception 'Entry not found';
  end if;
  return public.nexus_timebank_state(p_workspace_key);
end;
$function$;

revoke all on function public.nexus_timebank_delete_entry(text,uuid) from public;
grant execute on function public.nexus_timebank_delete_entry(text,uuid) to anon, authenticated;
