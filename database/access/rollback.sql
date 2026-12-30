-- Same installing owner. Explicitly unwind only #66. Unexpected dependencies
-- must fail the transaction instead of cascading through unrelated objects.
begin;
set local lock_timeout = '4s';
set local search_path = pg_catalog;
do $$
begin
  if (select proowner from pg_proc where oid='kryssklart.charge()'::regprocedure) <> current_user::regrole
    or (select proowner from pg_proc where oid='kryssklart.word_page(text,integer)'::regprocedure) <> 'kk66_lookup'::regrole
    or (select proowner from pg_proc where oid='search_stats.record_event(uuid,text,text,text,text,integer,integer)'::regprocedure) <> 'kk66_stats'::regrole
  then raise exception 'Unexpected rollback target'; end if;
end $$;
alter function kryssklart.word_page(text,integer) owner to current_user;
alter function kryssklart.answer_page(text,integer) owner to current_user;
alter function kryssklart.legacy_answers(text) owner to current_user;
alter function kryssklart.submit_report(text,text,text,text,integer) owner to current_user;
alter function kryssklart.report_digest() owner to current_user;
alter function search_stats.record_event(uuid,text,text,text,text,integer,integer) owner to current_user;
alter function kryssklart.sok(text,integer) security definer;
alter function kryssklart.clue_answers(text) security definer;
do $$
declare t regclass;
begin
  foreach t in array array['kryssklart.ord','kryssklart.long_word','kryssklart.dictionary',
    'puzzle_import.observations','puzzle_import.reviews','puzzle_import.evidence',
    'puzzle_import.grids','puzzle_import.documents','puzzle_import.batches',
    'puzzle_import.permissions']::regclass[] loop
    execute format('drop policy kk66_read on %s',t);
  end loop;
end $$;
drop policy kk66_meter on kryssklart.quota_day;
drop policy kk66_meter on kryssklart.search_usage;
drop policy kk66_salt on kryssklart.quota_day;
drop policy kk66_attempt on kryssklart.report_usage;
drop policy kk66_submit on kryssklart.reports;
drop policy kk66_count on kryssklart.reports;
drop policy kk66_expire on kryssklart.reports;
drop policy kk66_count on kryssklart.report_usage;
drop policy kk66_expire on kryssklart.report_usage;
drop policy kk66_event on search_stats.search_events;
drop policy kk66_return on search_stats.search_events;
drop policy kk66_counter on search_stats.budget;
drop policy kk66_counter on search_stats.search_daily;
drop policy kk66_counter on search_stats.search_terms_daily;
revoke all on function kryssklart.sok(text,integer), kryssklart.clue_answers(text),
  kryssklart.charge(), puzzle_import.clue_key(text) from kk66_lookup;
revoke all on function kryssklart.word_page(text,integer),
  kryssklart.answer_page(text,integer) from kk66_report;
revoke all on kryssklart.ord, kryssklart.long_word, kryssklart.dictionary,
  kryssklart.quota_day, kryssklart.search_usage, puzzle_import.observations,
  puzzle_import.reviews, puzzle_import.evidence, puzzle_import.grids,
  puzzle_import.documents, puzzle_import.batches, puzzle_import.permissions from kk66_lookup;
revoke all on kryssklart.quota_day, kryssklart.report_usage, kryssklart.reports from kk66_report;
revoke all on kryssklart.report_usage, kryssklart.reports from kk66_digest;
revoke all on search_stats.budget, search_stats.search_events, search_stats.search_daily,
  search_stats.search_terms_daily from kk66_stats;
revoke usage on schema kryssklart from kk66_lookup, kk66_report, kk66_digest;
revoke usage on schema puzzle_import from kk66_lookup;
revoke usage on schema search_stats from kk66_stats;
drop role kk66_lookup, kk66_report, kk66_stats, kk66_digest;
notify pgrst,'reload schema';
commit;
