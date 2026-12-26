create index ord_sortering on kryssklart.ord
  (langd, grundform desc, frekvens desc, ord);
analyze kryssklart.ord;

-- Bara serverns fasta fråga får läsa tabellen. Inga dynamiska SQL-fragment.
create function kryssklart.sok(monster text, start_rad integer)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  mask text;
  antal integer;
  svar jsonb;
begin
  if monster is null or octet_length(monster) > 20
    or monster collate "C" !~ '^[A-ZÅÄÖ?]{1,10}$'
    or start_rad is null or start_rad not between 0 and 313912 then
    raise exception 'Ogiltigt sökmönster eller startvärde' using errcode = '22023';
  end if;
  mask := replace(monster, '?', '_');
  select count(*) into antal
    from kryssklart.ord o
    where o.langd = char_length(monster) and o.ord like mask;
  select jsonb_agg(t.ord order by t.grundform desc, t.frekvens desc, t.ord) into svar
    from (
      select o.ord, o.grundform, o.frekvens from kryssklart.ord o
      where o.langd = char_length(monster) and o.ord like mask
      order by o.grundform desc, o.frekvens desc, o.ord
      limit 12 offset start_rad
    ) t;
  return jsonb_build_object('total', antal, 'words', coalesce(svar, '[]'::jsonb));
end;
$$;
revoke all on function kryssklart.sok(text,integer) from public, anon, authenticated;
grant usage on schema kryssklart to anon, authenticated;
grant execute on function kryssklart.sok(text,integer) to anon, authenticated;

create function public.kryssklart_sok(monster text, start_rad integer default 0)
returns jsonb language sql stable security invoker set search_path = ''
as $$ select kryssklart.sok(monster, start_rad) $$;
revoke all on function public.kryssklart_sok(text,integer) from public, anon, authenticated;
grant execute on function public.kryssklart_sok(text,integer) to anon, authenticated;
notify pgrst, 'reload schema';
