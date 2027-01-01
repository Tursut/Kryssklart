-- One-time upgrade after search, reports, analytics and the reviewed lookup.
-- Run as their common owner. A name collision must abort, never adopt a role.
begin;
set local lock_timeout = '4s';
set local search_path = pg_catalog;

-- Fail closed if a legacy or incomplete installation still grants table access.
do $$
declare client text;
begin
  if exists (select from pg_proc where pronamespace in
    ('kryssklart'::regnamespace,'search_stats'::regnamespace)
    and (proowner<>current_user::regrole or
      (prosecdef and not coalesce(proconfig @> array['search_path=""'],false)))) then
    raise exception 'Unexpected routine owner or search path';
  end if;
  foreach client in array array['anon','authenticated'] loop
    if has_schema_privilege(client,'puzzle_import','usage')
      or has_function_privilege(client,'kryssklart.sok(text,integer)','execute')
      or has_function_privilege(client,'kryssklart.clue_answers(text)','execute')
      or has_function_privilege(client,'kryssklart.charge()','execute')
      or has_function_privilege(client,'kryssklart.report_digest()','execute')
      or has_function_privilege(client,'search_stats.purge()','execute')
      or exists (select from pg_class where relnamespace in
        ('kryssklart'::regnamespace,'search_stats'::regnamespace,'puzzle_import'::regnamespace)
        and relkind in ('r','v') and ((relkind='r' and not relrowsecurity)
          or has_any_column_privilege(client,oid,'SELECT,INSERT,UPDATE,REFERENCES')
          or has_table_privilege(client,oid,'DELETE,TRUNCATE,TRIGGER'))) then
      raise exception 'Review client privileges and row security before upgrade';
    end if;
  end loop;
end $$;

create role kk66_lookup nologin noinherit;
create role kk66_report nologin noinherit;
create role kk66_stats nologin noinherit;
create role kk66_digest nologin noinherit;
grant kk66_lookup, kk66_report, kk66_stats, kk66_digest to current_user;

-- Owner transfer requires CREATE temporarily. No client receives membership.
grant usage, create on schema kryssklart to kk66_lookup, kk66_report, kk66_digest;
grant usage, create on schema search_stats to kk66_stats;
grant usage on schema puzzle_import to kk66_lookup;

-- Internal helpers now run under the restricted caller. The outer entry
-- points keep their fixed empty search path and existing execute ACLs.
alter function kryssklart.sok(text,integer) security invoker;
alter function kryssklart.clue_answers(text) security invoker;
grant execute on function kryssklart.sok(text,integer), kryssklart.clue_answers(text),
  kryssklart.charge(), puzzle_import.clue_key(text) to kk66_lookup;

grant select on kryssklart.ord, kryssklart.long_word, kryssklart.dictionary to kk66_lookup;
grant select, insert, delete on kryssklart.quota_day, kryssklart.search_usage to kk66_lookup;
grant update(last_second,counts) on kryssklart.search_usage to kk66_lookup;
grant select(id,puzzle_id,row_no,col_no,direction,answer,normalized_clue)
  on puzzle_import.observations to kk66_lookup;
grant select(id,decision,observation_id) on puzzle_import.reviews to kk66_lookup;
grant select(grid_id,observation_id) on puzzle_import.evidence to kk66_lookup;
grant select(id,document_id) on puzzle_import.grids to kk66_lookup;
grant select(id,batch_id) on puzzle_import.documents to kk66_lookup;
grant select(batch_id,withdrawn_at) on puzzle_import.batches to kk66_lookup;
grant select(id,document_id,rights) on puzzle_import.permissions to kk66_lookup;

-- RLS policies and SQL privileges must both allow the operation.
do $$
declare t regclass;
begin
  foreach t in array array['kryssklart.ord','kryssklart.long_word','kryssklart.dictionary',
    'puzzle_import.observations','puzzle_import.reviews','puzzle_import.evidence',
    'puzzle_import.grids','puzzle_import.documents','puzzle_import.batches',
    'puzzle_import.permissions']::regclass[] loop
    execute format('create policy kk66_read on %s for select to kk66_lookup using (true)',t);
  end loop;
end $$;
create policy kk66_meter on kryssklart.quota_day to kk66_lookup using (true) with check (true);
create policy kk66_meter on kryssklart.search_usage to kk66_lookup using (true) with check (true);

alter function kryssklart.word_page(text,integer) owner to kk66_lookup;
alter function kryssklart.answer_page(text,integer) owner to kk66_lookup;
alter function kryssklart.legacy_answers(text) owner to kk66_lookup;

-- Reports recheck a bounded page, never the underlying dictionary tables.
grant execute on function kryssklart.word_page(text,integer),
  kryssklart.answer_page(text,integer) to kk66_report;
grant select(day_id,salt) on kryssklart.quota_day to kk66_report;
grant select, insert, update(attempts) on kryssklart.report_usage to kk66_report;
grant insert(kind,term,choice,note) on kryssklart.reports to kk66_report;
create policy kk66_salt on kryssklart.quota_day for select to kk66_report using (true);
create policy kk66_attempt on kryssklart.report_usage to kk66_report using (true) with check (true);
create policy kk66_submit on kryssklart.reports for insert to kk66_report with check (true);
alter function kryssklart.submit_report(text,text,text,text,integer) owner to kk66_report;

-- A private digest can count pending rows and expire old records without reading text.
grant select(status,created_at), delete on kryssklart.reports to kk66_digest;
grant select(day_id), delete on kryssklart.report_usage to kk66_digest;
create policy kk66_count on kryssklart.reports for select to kk66_digest using (true);
create policy kk66_expire on kryssklart.reports for delete to kk66_digest
  using (created_at <= now()-interval '696 hours');
create policy kk66_count on kryssklart.report_usage for select to kk66_digest using (true);
create policy kk66_expire on kryssklart.report_usage for delete to kk66_digest
  using (day_id < floor(extract(epoch from now())/86400));
alter function kryssklart.report_digest() owner to kk66_digest;

-- RETURNING * needs SELECT on events. Only permit rows from the current statement.
grant insert, select on search_stats.search_events to kk66_stats;
create policy kk66_event on search_stats.search_events for insert to kk66_stats with check (true);
create policy kk66_return on search_stats.search_events for select to kk66_stats
  using (received_at=statement_timestamp());
grant select, insert, update on search_stats.budget to kk66_stats;
grant insert, select, update(searches,elapsed_sum_ms)
  on search_stats.search_daily to kk66_stats;
grant insert, select, update(searches) on search_stats.search_terms_daily to kk66_stats;
create policy kk66_counter on search_stats.budget to kk66_stats using (true) with check (true);
create policy kk66_counter on search_stats.search_daily to kk66_stats using (true) with check (true);
create policy kk66_counter on search_stats.search_terms_daily to kk66_stats using (true) with check (true);
alter function search_stats.record_event(uuid,text,text,text,text,integer,integer) owner to kk66_stats;
revoke create on schema kryssklart from kk66_lookup, kk66_report, kk66_digest;
revoke create on schema search_stats from kk66_stats;
notify pgrst,'reload schema';
commit;
