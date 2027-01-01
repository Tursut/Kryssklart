-- Disposable database only. Run after install and again after rollback.
begin;
set local plpgsql.check_asserts = on;
do $$
declare
  client text;
  worker text;
  target regclass;
begin
  foreach client in array array['anon','authenticated'] loop
    assert not has_schema_privilege(client,'puzzle_import','usage');
    assert not has_function_privilege(client,'kryssklart.sok(text,integer)','execute');
    assert not has_function_privilege(client,'kryssklart.clue_answers(text)','execute');
    assert not has_function_privilege(client,'kryssklart.charge()','execute');
    assert not has_function_privilege(client,'kryssklart.report_digest()','execute');
    assert not has_function_privilege(client,'search_stats.purge()','execute');
    for target in select oid from pg_class where relnamespace in
      ('kryssklart'::regnamespace,'puzzle_import'::regnamespace,'search_stats'::regnamespace)
      and relkind in ('r','v')
    loop
      assert not has_any_column_privilege(client,target,'SELECT,INSERT,UPDATE,REFERENCES');
      assert not has_table_privilege(client,target,'DELETE,TRUNCATE,TRIGGER');
    end loop;
    execute format('set local role %I',client);
    begin
      perform * from kryssklart.ord;
      raise exception 'Direct read succeeded';
    exception when insufficient_privilege then null;
    end;
    assert public.kryssklart_sok('B?K',0)->'words' ? 'BOK';
    assert public.kryssklart_sok('FORTFARANDE',0)->'words' ? 'FORTFARANDE';
    assert public.kryssklart_answers(encode(sha256(convert_to('gås runt i mekka','UTF8')),'hex'),0)->'words' ? 'KABA';
    perform public.kryssklart_ledtrad(repeat('a',64));
    assert public.kryssklart_report('letters','B?K','BOK','',0);
    perform public.observe_search(gen_random_uuid(),'letters','B?K','form','ok',1,20);
    reset role;
  end loop;
  assert (select count(*)=2 from search_stats.search_events);
  assert (select sum(searches)=2 from search_stats.search_terms_daily);
  assert (select sum(searches)=2 from search_stats.search_daily);
  update search_stats.search_events set received_at=now()-interval '31 days';
  perform search_stats.purge();
  assert not exists(select from search_stats.search_events);
  assert (select sum(searches)=2 from search_stats.search_terms_daily);
  assert (select pending=2 from kryssklart.report_digest());
  if to_regrole('kk66_lookup') is null then
    assert (select proowner=current_user::regrole from pg_proc where oid='kryssklart.word_page(text,integer)'::regprocedure);
    return;
  end if;
  assert (select count(*)=6 from pg_proc where prosecdef
          and proowner in ('kk66_lookup'::regrole,'kk66_report'::regrole,
                           'kk66_digest'::regrole,'kk66_stats'::regrole)
          and proconfig @> array['search_path=""']);
  assert not exists(select from pg_proc where prosecdef
      and oid in ('kryssklart.sok(text,integer)'::regprocedure,'kryssklart.clue_answers(text)'::regprocedure));
  foreach worker in array array['kk66_lookup','kk66_report','kk66_digest','kk66_stats'] loop
    assert (select not (rolsuper or rolcanlogin or rolbypassrls or rolcreaterole or rolcreatedb)
            from pg_roles where rolname=worker);
    assert not pg_has_role('anon',worker,'MEMBER') and not pg_has_role('authenticated',worker,'MEMBER');
    assert not has_schema_privilege(worker,'kryssklart','CREATE');
    assert not has_schema_privilege(worker,'search_stats','CREATE');
  end loop;
  assert not has_column_privilege('kk66_digest','kryssklart.reports','note','select');
  assert not has_column_privilege('kk66_lookup','puzzle_import.evidence','trace','select');
  assert not has_table_privilege('kk66_report','kryssklart.dictionary','select');
  assert not has_table_privilege('kk66_stats','search_stats.search_events','delete');
  assert not has_table_privilege('kk66_lookup','kryssklart.reports','select');
end $$;
rollback;
