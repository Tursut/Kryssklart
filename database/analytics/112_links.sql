-- Upgrade an existing #35 installation as the database administrator before deploying the client.
-- CREATE OR REPLACE preserves the current owner (including kk66_stats) and grants.
begin;
set local lock_timeout = '5s';
alter table search_stats.search_events
  drop constraint search_events_method_check,
  add constraint search_events_method_check
    check (method in ('preview','form','answer','example','deeplink','shared_link'));

create or replace function search_stats.record_event(event_id uuid, kind text, term text, method text,
  outcome text, matches integer, elapsed_ms integer)
returns void language plpgsql security definer set search_path='' as $$
declare
  item search_stats.search_events%rowtype;
  stamp timestamptz := statement_timestamp();
begin
  if octet_length(term)>480 or octet_length(kind)>8 or octet_length(method)>11 or octet_length(outcome)>8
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

  -- Only newly accepted events reach this point. Keep exact match buckets for weighted averages.
  if item.outcome='ok' then
    insert into search_stats.search_terms_daily as t values
      (item.day,item.kind,item.term,item.method,item.matches,item.engine,item.dictionary,1)
    on conflict on constraint search_terms_daily_pkey do update set searches=t.searches+1;
  end if;
exception when check_violation or not_null_violation then
  return;
end $$;

commit;
