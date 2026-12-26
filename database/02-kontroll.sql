-- Kontrollera alla fyra fält i varje rad med en oberoende beräknad kontrollsumma.
do $$
declare
  antal bigint;
  kontroll text;
begin
  select count(*), encode(sha256(convert_to(string_agg(
    ord || ':' || langd || ':' || grundform::int || ':' || frekvens, E'\n' order by ord
  ), 'UTF8')), 'hex')
  into antal, kontroll from kryssklart.ord;
  if antal <> 313912 or kontroll is distinct from '209d666528aaaf5d87cbad58aa6985ecd94070c5c2777b9e899fabad038d83fa' then
    raise exception 'Ordlistan stämmer inte. Antal %, kontrollsumma %', antal, kontroll;
  end if;
end $$;
