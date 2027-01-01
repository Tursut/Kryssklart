-- Run only against an isolated copy. Changes are rolled back.
begin;
truncate kryssklart.search_usage, kryssklart.quota_day;
insert into kryssklart.dictionary(digest,answer,source)
  select repeat('a',64),word,'wiktionary' from unnest(array['ABC','BOK','ÖGA','ÅRA','ÄRA']) word;
set local request.headers = '{"x-forwarded-for":"192.0.2.1"}';
insert into kryssklart.dictionary(digest,answer,source) values
  (repeat('b',64),'ÖÖÖ','sample'),
  (repeat('b',64),'AAA','inflection'),
  (repeat('b',64),'ÖÖÖ','inflection');
set local role anon;
do $$
declare
  page jsonb;
  key_hash text := encode(sha256(convert_to('gås runt i mekka','UTF8')),'hex');
begin
  if has_table_privilege('kryssklart.dictionary','select')
     or has_table_privilege('kryssklart.long_word','select')
     or has_table_privilege('kryssklart.ord','select')
     or has_function_privilege('kryssklart.sok(text,integer)','execute')
     or has_function_privilege('kryssklart.clue_answers(text)','execute') then
    raise exception 'Direct access is open';
  end if;
  page := public.kryssklart_answers(repeat('a',64),0);
  if page->'words' <> '["BOK","ABC","ÅRA","ÄRA","ÖGA"]'::jsonb or page->'wiki' <> page->'words' then
    raise exception 'Wrong ranking or attribution: %',page;
  end if;
  page := public.kryssklart_answers(repeat('b',64),0);
  if page->'words' <> '["ÖÖÖ","AAA"]'::jsonb or page->'wiki' <> '[]'::jsonb then
    raise exception 'Exact priority, deduplication or attribution failed: %',page;
  end if;
  page := public.kryssklart_answers(key_hash,0);
  if not (page->'words' ? 'KABA') then raise exception 'Missing KABA'; end if;
  if not (public.kryssklart_sok('B?K',0)->'words' ? 'BOK') then raise exception 'Missing BOK'; end if;
  page := public.kryssklart_sok(repeat('?',11),0);
  if jsonb_array_length(page->'words')<>12 or page#>>'{words,0}'<>'FORTFARANDE'
    or page#>>'{words,0}'=public.kryssklart_sok(repeat('?',11),12)#>>'{words,0}'
    then raise exception 'Long word paging failed'; end if;
  begin
    perform public.kryssklart_sok('B%K',0);
    raise exception 'Invalid mask accepted';
  exception when invalid_parameter_value then null; end;
  perform public.kryssklart_ledtrad(key_hash);
  begin
    perform public.kryssklart_sok('???',24);
    raise exception 'Broad page accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.kryssklart_sok('B??',109);
    raise exception 'Offset accepted';
  exception when invalid_parameter_value then null; end;
  begin
    perform public.kryssklart_answers(key_hash,120);
    raise exception 'Deep page accepted';
  exception when invalid_parameter_value then null; end;
end $$;
reset role;
-- Shared network: 7 prior calls, then 8 more previews in a single burst.
select kryssklart.charge() from generate_series(1,8);
set local request.headers = '{"x-forwarded-for":"198.51.100.2, 192.0.2.1"}';
set local role authenticated;
do $$
begin
  if has_table_privilege('kryssklart.dictionary','select') then raise exception 'Access open'; end if;
  begin
    perform public.kryssklart_sok('B?K',0);
    raise exception 'Missing rate limit';
  exception when sqlstate 'PT429' then null; end;
end $$;
reset role;
do $$
declare
  caps integer[] := array[15,60,600,3000];
  seconds integer[] := array[10,60,3600,86400];
  delay text;
begin
  for i in 1..4 loop
    update kryssklart.search_usage set counts=array[0,0,0,0];
    update kryssklart.search_usage set counts[i]=caps[i];
    begin
      perform public.kryssklart_answers(repeat('a',64),0);
      raise exception 'Missing cap %',i;
    exception when sqlstate 'PT429' then
      get stacked diagnostics delay = pg_exception_detail;
      if delay::int not between 1 and seconds[i] then raise exception 'Invalid wait'; end if;
    end;
    update kryssklart.search_usage set last_second=last_second-seconds[i];
    perform public.kryssklart_ledtrad(repeat('a',64));
  end loop;
  update kryssklart.search_usage set counts=array[15,60,600,3000];
  -- Mobile network change receives its own budget.
  perform set_config('request.headers','{"x-forwarded-for":"192.0.2.9"}',true);
  perform public.kryssklart_sok('B?K',0);
  if (select count(*) from kryssklart.search_usage)<>2 then raise exception 'Network isolation failed'; end if;
end $$;
rollback;
