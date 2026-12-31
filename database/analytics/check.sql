-- Synthetic data only. Run after install.sql in an empty disposable database.
begin;
set local role anon;
do $$
begin
  if has_table_privilege('search_stats.search_events','select,insert,update,delete')
    or has_table_privilege('search_stats.search_daily','select')
    or has_table_privilege('search_stats.search_terms_daily','select')
    or has_function_privilege('search_stats.purge()','execute')
    then raise exception 'Unexpected client access'; end if;
end $$;
select public.observe_search('00000000-0000-4000-8000-000000000001','letters','B?K','form','ok',12,125);
select public.observe_search('00000000-0000-4000-8000-000000000001','letters','B?K','form','ok',12,125);
select public.observe_search(gen_random_uuid(),'letters','abc','form','ok',12,125);
select public.observe_search(gen_random_uuid(),'letters','B?K','form','error',null,7);
reset role;
alter table search_stats.search_events alter column received_at set default now()-interval '800 days';
set local role anon;
select public.observe_search(gen_random_uuid(),'clue','provord','form','ok',0,10) from generate_series(1,5);
reset role;
alter table search_stats.search_events alter column received_at set default statement_timestamp();
set local role authenticated;
select public.observe_search(gen_random_uuid(),'clue',null,'form','error',null,7) from generate_series(1,2);
select public.observe_search(gen_random_uuid(),'clue','provord','form','ok',2,20);
reset role;
do $$
begin
  if (select count(*) from search_stats.search_events)<>9
     or (select sum(searches) from search_stats.search_daily where outcome='ok')<>7
     or (select count(*) from search_stats.search_daily where matches is null and searches=2)<>1
     or (select count(*) from search_stats.search_events where known_letters=2 and word_length=3)<>1
     then raise exception 'Counts or dimensions incorrect'; end if;
  update search_stats.search_events set received_at=now()-interval '31 days';
  perform search_stats.purge();
  perform search_stats.purge();
  if exists(select from search_stats.search_events) or not exists(select from search_stats.search_daily)
    then raise exception 'Raw expiry failed'; end if;
  if (select count(*) from search_stats.search_terms_daily)<>3
     or (select count(distinct day) from search_stats.search_terms_daily where term='provord')<>2
     or not exists(select from search_stats.search_terms_daily where term='provord'
                   and searches=5 and matches=0 and day<current_date-790)
     or not exists(select from search_stats.search_terms_daily where term='B?K' and searches=1)
     or (select sum(matches * searches) / sum(searches) from search_stats.search_terms_daily
         where term='provord') is distinct from 2::numeric/6
    then raise exception 'Daily term history incorrect after expiry'; end if;
  update search_stats.budget set daily=10000;
  perform public.observe_search(gen_random_uuid(),'clue','sample','form','ok',0,12);
  if exists(select from search_stats.search_events) then raise exception 'Write cap failed'; end if;
end $$;
rollback;

-- Both kinds of link keep their own buckets even for the same term and match count.
begin;
set local role anon;
select public.observe_search(gen_random_uuid(),'clue','provord','form','ok',0,10);
select public.observe_search(gen_random_uuid(),'clue','provord','deeplink','ok',0,10);
set local role authenticated;
select public.observe_search(gen_random_uuid(),'clue','provord','shared_link','ok',0,10);
select public.observe_search(gen_random_uuid(),'clue','provord','unknown','ok',0,10);
reset role;
do $$
begin
  if (select count(*) from search_stats.search_events) <> 3
     or (select sum(searches) from search_stats.search_daily
         where method not in ('deeplink','shared_link')) is distinct from 1::numeric
     or (select count(distinct method) from search_stats.search_terms_daily
         where term='provord' and searches=1) <> 3
    then raise exception 'Link and ordinary searches must remain separate'; end if;
end $$;
rollback;
