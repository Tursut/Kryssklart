-- Additive upgrade after database/search/api.sql. Run as the search schema owner.
begin;
create table kryssklart.reports (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('letters','clue')),
  term text not null check (char_length(term) between 1 and 120),
  choice text collate "C" not null check (choice ~ '^[A-ZÅÄÖ]{1,21}$'),
  note text not null check (char_length(note)<=400),
  status text not null default 'pending' check (status in ('pending','reviewed','corrected','dismissed'))
);
create index report_group on kryssklart.reports(kind,term,choice);
create unlogged table kryssklart.report_usage (
  day_id bigint not null, peer_id bytea not null, attempts integer not null,
  primary key(day_id,peer_id)
);
alter table kryssklart.reports enable row level security;
alter table kryssklart.report_usage enable row level security;
revoke all on kryssklart.reports,kryssklart.report_usage from public,anon,authenticated,service_role;
revoke all on sequence kryssklart.reports_id_seq from public,anon,authenticated,service_role;

create function kryssklart.submit_report(kind text,term text,choice text,note text,page_start integer)
returns boolean language plpgsql volatile security definer set search_path = '' as $$
declare
  headers jsonb := nullif(current_setting('request.headers',true),'')::jsonb;
  peer text := btrim(split_part(headers->>'x-forwarded-for', ',', -1));
  tick bigint := floor(extract(epoch from transaction_timestamp()));
  today bigint := tick/86400;
  token bytea;
  page jsonb;
begin
  if kind is null or kind not in ('clue','letters') or term is null
     or char_length(term) not between 1 and 120 or term ~ '[[:cntrl:]]'
     or choice is null or choice collate "C" !~ '^[A-ZÅÄÖ]{1,21}$'
     or note is null or char_length(note)>400 then
    raise sqlstate '22023' using message='Invalid report';
  end if;
  -- Repeat the bounded lookup, including its offset checks and shared quota.
  if kind='clue' then
    page := kryssklart.answer_page(encode(sha256(convert_to(term,'UTF8')),'hex'),page_start);
  else
    page := kryssklart.word_page(term,page_start);
  end if;
  select sha256(convert_to(salt::text || ':reports:' || coalesce(nullif(peer,''),'unknown'),'UTF8'))
    into strict token from kryssklart.quota_day where day_id=today;
  insert into kryssklart.report_usage as u values(today,token,1)
    on conflict(day_id,peer_id) do update set attempts=u.attempts+1 where u.attempts<10;
  if not found then
    raise sqlstate 'PT429' using message='För många rapporter.', detail=(86400-tick%86400)::text;
  end if;
  if not ((page->'words') ? choice) then return false; end if;
  insert into kryssklart.reports(kind,term,choice,note)
    values(kind,term,choice,btrim(note));
  return true;
end;
$$;
create function public.kryssklart_report(kind text,term text,choice text,note text,page_start integer)
returns boolean language sql volatile security invoker set search_path = ''
as $$ select kryssklart.submit_report(kind,term,choice,note,page_start) $$;
revoke all on function public.kryssklart_report(text,text,text,text,integer),
  kryssklart.submit_report(text,text,text,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.kryssklart_report(text,text,text,text,integer),
  kryssklart.submit_report(text,text,text,text,integer) to anon,authenticated;

-- Daily private job. Never return visitor text, identifiers or search terms.
create function kryssklart.report_digest() returns table(pending bigint,table_id oid)
language plpgsql volatile security definer set search_path = '' as $$
begin
  delete from kryssklart.reports where created_at <= now()-interval '696 hours';
  delete from kryssklart.report_usage where day_id < floor(extract(epoch from now())/86400);
  return query select count(*),'kryssklart.reports'::regclass::oid
    from kryssklart.reports where status='pending';
end;
$$;
revoke all on function kryssklart.report_digest() from public,anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;
