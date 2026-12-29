-- Run only against an isolated copy. Changes are rolled back.
begin;
truncate kryssklart.quota;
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
end $$;
reset role;
update kryssklart.quota set calls=90;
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
rollback;
