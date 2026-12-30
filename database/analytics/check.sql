-- Synthetic data only. Run after install.sql in an empty disposable database.
begin;
set local role anon;
do $$
begin
  if has_table_privilege('search_stats.search_events','select,insert,update,delete')
    or has_table_privilege('search_stats.search_daily','select')
    or has_table_privilege('search_stats.search_terms_daily','select')
    or has_function_privilege('search_stats.purge()','execute')
    or has_function_privilege('search_stats.retain_reviewed(uuid)','execute')
    then raise exception 'Unexpected client access'; end if;
end $$;
select public.observe_search('00000000-0000-4000-8000-000000000001','letters','B?K','form','ok',12,125);
select public.observe_search('00000000-0000-4000-8000-000000000001','letters','B?K','form','ok',12,125);
select public.observe_search(gen_random_uuid(),'letters','abc','form','ok',12,125);
select public.observe_search(gen_random_uuid(),'letters','B?K','form','error',null,7);
select public.observe_search(gen_random_uuid(),'clue','provord','form','ok',0,10) from generate_series(1,5);
set local role authenticated;
select public.observe_search(gen_random_uuid(),'clue',null,'form','error',null,7) from generate_series(1,2);
select public.observe_search(gen_random_uuid(),'clue','provord','form','ok',2,20);
reset role;
do $$
declare
  example uuid;
begin
  if (select count(*) from search_stats.search_events)<>9
     or (select sum(searches) from search_stats.search_daily where outcome='ok')<>7
     or (select count(*) from search_stats.search_daily where matches is null and searches=2)<>1
     or (select count(*) from search_stats.search_events where known_letters=2 and word_length=3)<>1
     then raise exception 'Counts or dimensions incorrect'; end if;
  update search_stats.search_events set received_at=now()-interval '7 days' where matches=0;
  if (select count(distinct day) from search_stats.search_events where term='provord')<>2 then
    raise exception 'Time periods missing'; end if;
  select event_id into example from search_stats.search_events where matches=0 limit 1;
  perform search_stats.retain_reviewed(example);
  perform search_stats.retain_reviewed(example);
  if (select count(*) from search_stats.search_terms_daily where searches=5 and matches=0)<>1
    then raise exception 'Reviewed zero-hit group missing'; end if;
  update search_stats.search_events set received_at=now()-interval '31 days';
  perform search_stats.purge();
  if exists(select from search_stats.search_events) or not exists(select from search_stats.search_daily)
    then raise exception 'Raw expiry failed'; end if;
  update search_stats.search_terms_daily set day=current_date-800;
  perform search_stats.purge();
  if exists(select from search_stats.search_terms_daily) then raise exception 'Term expiry failed'; end if;
  update search_stats.budget set daily=10000;
  perform public.observe_search(gen_random_uuid(),'clue','sample','form','ok',0,12);
  if exists(select from search_stats.search_events) then raise exception 'Write cap failed'; end if;
end $$;
rollback;
