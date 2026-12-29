begin;
-- Only the bounded functions may invoke the existing lookup implementations.
revoke execute on function kryssklart.sok(text,integer), kryssklart.clue_answers(text)
  from public, anon, authenticated, service_role;

create or replace function kryssklart.charge() returns void
language plpgsql volatile set search_path = '' as $$
declare
  headers jsonb := nullif(current_setting('request.headers',true),'')::jsonb;
  -- Use the gateway-appended hop, ignoring any client-supplied prefix.
  peer text := btrim(split_part(headers->>'x-forwarded-for', ',', -1));
  bucket integer := hashtext(coalesce(nullif(peer,''),'unknown')) & 65535;
  used integer;
begin
  insert into kryssklart.quota as q values (bucket,date_trunc('minute',transaction_timestamp()),1)
  on conflict (slot) do update set minute=excluded.minute,
    calls=case when q.minute=excluded.minute then q.calls+1 else 1 end
  returning calls into used;
  if used > 90 then
    raise sqlstate 'PT429' using message='För många sökningar. Försök igen om en minut.';
  end if;
end;
$$;

create or replace function kryssklart.word_page(pattern text, skip_rows integer)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare
  mask text;
  hits integer;
  page jsonb;
begin
  if pattern is null or octet_length(pattern)>42 or pattern collate "C" !~ '^[A-ZÅÄÖ?]{1,21}$'
     or skip_rows is null or skip_rows not between 0 and 520194 then
    raise exception 'Invalid pattern or offset' using errcode='22023';
  end if;
  perform kryssklart.charge();
  if char_length(pattern)<=10 then
    return kryssklart.sok(pattern,skip_rows);
  end if;
  mask := replace(pattern,'?','_');
  select count(*) into hits from kryssklart.long_word
    where length=char_length(pattern) and word like mask;
  select jsonb_agg(word order by position) into page from (
    select word,position from kryssklart.long_word
    where length=char_length(pattern) and word like mask order by position limit 12 offset skip_rows
  ) t;
  return jsonb_build_object('total',hits,'words',coalesce(page,'[]'));
end;
$$;

create or replace function kryssklart.answer_page(key_hash text, skip_rows integer)
returns jsonb language plpgsql volatile security definer set search_path = '' as $$
begin
  if key_hash is null or octet_length(key_hash)<>64 or key_hash collate "C" !~ '^[a-f0-9]{64}$'
     or skip_rows is null or skip_rows not between 0 and 10000 then
    raise exception 'Invalid key or offset' using errcode='22023';
  end if;
  perform kryssklart.charge();
  return (
    with candidates as (
      select answer,0::bigint as puzzles,source='wiktionary' as wiki,source='inflection' as inferred
        from kryssklart.dictionary where digest=key_hash
      union all
      select answer,puzzles,false,false from kryssklart.clue_answers(key_hash)
    ), ranked as materialized (
      select answer,bool_or(wiki) as wiki,
        -- A-Z sort before lowercase a,b,c in C, giving Swedish Å,Ä,Ö order.
        row_number() over (order by char_length(answer),max(puzzles) desc,bool_and(inferred),translate(answer,'ÅÄÖ','abc') collate "C") as n
      from candidates group by answer
    ), page as (
      select * from ranked where n>skip_rows and n<=skip_rows+12
    )
    select jsonb_build_object('total',(select count(*) from ranked),
      'words',coalesce(jsonb_agg(answer order by n),'[]'),
      'wiki',coalesce(jsonb_agg(answer order by n) filter(where wiki),'[]')) from page
  );
end;
$$;

-- Cached clients still call this endpoint for reviewed observations only.
create or replace function kryssklart.legacy_answers(key_hash text)
returns table(answer text,puzzles bigint)
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform kryssklart.charge();
  return query select * from kryssklart.clue_answers(key_hash) limit 12;
end;
$$;
create or replace function public.kryssklart_ledtrad(nyckel text)
returns table(answer text,puzzles bigint) language sql volatile security invoker set search_path = ''
as $$ select * from kryssklart.legacy_answers(nyckel) $$;
create or replace function public.kryssklart_sok(monster text,start_rad integer default 0)
returns jsonb language sql volatile security invoker set search_path = ''
as $$ select kryssklart.word_page(monster,start_rad) $$;
create or replace function public.kryssklart_answers(nyckel text,start_rad integer default 0)
returns jsonb language sql volatile security invoker set search_path = ''
as $$ select kryssklart.answer_page(nyckel,start_rad) $$;
revoke all on function kryssklart.charge(), kryssklart.word_page(text,integer),
  kryssklart.answer_page(text,integer), kryssklart.legacy_answers(text),
  public.kryssklart_answers(text,integer), public.kryssklart_sok(text,integer),
  public.kryssklart_ledtrad(text) from public, anon, authenticated, service_role;
grant execute on function kryssklart.word_page(text,integer),
  kryssklart.answer_page(text,integer), kryssklart.legacy_answers(text),
  public.kryssklart_answers(text,integer), public.kryssklart_sok(text,integer),
  public.kryssklart_ledtrad(text) to anon, authenticated;
notify pgrst,'reload schema';
commit;
