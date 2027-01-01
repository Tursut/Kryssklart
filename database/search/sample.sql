-- Only for disposable CI databases. Check two pages with synthetic entries.
insert into kryssklart.dictionary (digest, answer, source)
values (encode(sha256(convert_to('gås runt i mekka','UTF8')),'hex'),'KABA','sample');
insert into kryssklart.long_word (word,position)
select case when i=1 then 'FORTFARANDE' else repeat('X',10)||chr(64+i) end,i
from generate_series(1,13) as i;
