-- Additive, single installation. No changes to the search path or its quotas.
begin;
create schema search_stats;
revoke all on schema search_stats from public, anon, authenticated, service_role;
alter default privileges in schema search_stats revoke all on tables from public, anon, authenticated, service_role;

create table search_stats.search_events (
  event_id uuid primary key,
  received_at timestamptz not null default statement_timestamp(),
  day date generated always as ((received_at at time zone 'Europe/Stockholm')::date) stored,
  kind text not null check (kind in ('letters','clue')),
  term text,
  method text not null check (method in ('preview','form','answer','example')),
  outcome text not null check (outcome in ('ok','error','timeout','limited')),
  matches integer,
  elapsed_ms integer not null check (elapsed_ms between 0 and 600000),
  word_length integer generated always as (case when kind='letters' then length(term) end) stored,
  known_letters integer generated always as (case when kind='letters' then length(replace(term,'?','')) end) stored,
  engine text not null default 'v1',
  dictionary text not null default 'baseline-35',
  check ((outcome='ok' and term is not null and length(trim(term)) between 1 and 120
          and (kind='clue' or term collate "C" ~ '^[A-ZÅÄÖ?]{1,21}$')
          and matches is not null and matches between 0 and 10000000)
      or (outcome<>'ok' and term is null and matches is null))
);
create index events_expiry on search_stats.search_events(received_at);
create table search_stats.search_daily (
  day date, kind text, method text, outcome text,
  matches integer, engine text, dictionary text,
  searches bigint not null, elapsed_sum_ms bigint not null,
  constraint daily_group unique nulls not distinct (day,kind,method,outcome,matches,engine,dictionary)
);
create table search_stats.search_terms_daily (
  day date, kind text, term text, matches integer, engine text, dictionary text,
  searches bigint not null,
  primary key(day,kind,term,matches,engine,dictionary)
);
-- Independent global write budget, no link to the address-based search quota.
create table search_stats.budget (
  singleton boolean primary key check (singleton),
  minute timestamptz not null, used integer not null,
  day date not null, daily integer not null
);
alter table search_stats.search_events enable row level security;
alter table search_stats.search_daily enable row level security;
alter table search_stats.search_terms_daily enable row level security;
alter table search_stats.budget enable row level security;
revoke all on all tables in schema search_stats from public,anon,authenticated,service_role;

create function search_stats.record_event(event_id uuid, kind text, term text, method text,
  outcome text, matches integer, elapsed_ms integer)
returns void language plpgsql security definer set search_path='' as $$
declare
  item search_stats.search_events%rowtype;
  stamp timestamptz := statement_timestamp();
begin
  if octet_length(term)>480 or octet_length(kind)>8 or octet_length(method)>8 or octet_length(outcome)>8
    then return; end if;
  insert into search_stats.budget as b values
    (true,date_trunc('minute',stamp),1,(stamp at time zone 'Europe/Stockholm')::date,1)
  on conflict (singleton) do update set
    minute=greatest(b.minute,excluded.minute),
    used=case when b.minute<excluded.minute then 1 else b.used+1 end,
    day=greatest(b.day,excluded.day),
    daily=case when b.day<excluded.day then 1 else b.daily+1 end
  where (b.minute<excluded.minute or b.used<120) and (b.day<excluded.day or b.daily<10000);
  if not found then return; end if;

  insert into search_stats.search_events(event_id,kind,term,method,outcome,matches,elapsed_ms)
    values ($1,$2,$3,$4,$5,$6,$7)
    on conflict do nothing returning * into item;
  if not found then return; end if;

  insert into search_stats.search_daily as d values
    (item.day,item.kind,item.method,item.outcome,item.matches,item.engine,item.dictionary,1,item.elapsed_ms)
  on conflict on constraint daily_group do update
    set searches=d.searches+1, elapsed_sum_ms=d.elapsed_sum_ms+excluded.elapsed_sum_ms;
exception when check_violation or not_null_violation then
  return;
end $$;

create function public.observe_search(event_id uuid, kind text, term text, method text,
  outcome text, matches integer, elapsed_ms integer)
returns void language sql volatile security invoker set search_path='' as $$
  select search_stats.record_event($1,$2,$3,$4,$5,$6,$7)
$$;
revoke all on function public.observe_search(uuid,text,text,text,text,integer,integer)
  from public,anon,authenticated,service_role;
grant usage on schema search_stats to anon,authenticated;
grant execute on function public.observe_search(uuid,text,text,text,text,integer,integer)
  to anon,authenticated;

-- The owner approves a reviewed group by example UUID. No automatic free-text promotion.
create function search_stats.retain_reviewed(example uuid) returns void
language sql set search_path='' as $$
  insert into search_stats.search_terms_daily
  select e.day,e.kind,e.term,e.matches,e.engine,e.dictionary,count(*)
  from search_stats.search_events e join search_stats.search_events sample
    on sample.event_id=example and (e.kind,e.term)=(sample.kind,sample.term)
  where e.outcome='ok' and e.method<>'example'
    and e.day < (now() at time zone 'Europe/Stockholm')::date
    and e.received_at > now()-interval '30 days'
  group by e.day,e.kind,e.term,e.matches,e.engine,e.dictionary having count(*)>=5
  on conflict(day,kind,term,matches,engine,dictionary) do update set searches=excluded.searches
$$;

create function search_stats.purge() returns void language sql set search_path='' as $$
  delete from search_stats.search_events where received_at<=now()-interval '719 hours';
  delete from search_stats.search_terms_daily
    where day<=((now() at time zone 'Europe/Stockholm')::date-interval '24 months')::date
$$;
revoke all on all functions in schema search_stats from public,anon,authenticated,service_role;
grant execute on function search_stats.record_event(uuid,text,text,text,text,integer,integer)
  to anon,authenticated;
notify pgrst,'reload schema';
commit;
