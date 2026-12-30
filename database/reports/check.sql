-- Run after the disposable search fixture and API. All example reports roll back.
begin;
set local role anon;
do $$
begin
  if public.kryssklart_report('clue','gås runt i mekka','KABA','Testförslag',0) is not true
     or public.kryssklart_report('letters','B?K','BOK','',0) is not true
     or public.kryssklart_report('letters','B?K','BOK','Annat förslag',0) is not true
     or public.kryssklart_report('letters','B?K','KABA','',0) is not false then
    raise exception 'Unexpected report result';
  end if;
  begin
    perform public.kryssklart_report('letters','B?K','BOK',repeat('x',401),0);
    raise exception 'Oversize note accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform * from kryssklart.reports;
    raise exception 'Queue visible';
  exception when insufficient_privilege then null;
  end;
  begin
    perform kryssklart.report_digest();
    raise exception 'Digest visible';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
do $$
begin
  if (select pending from kryssklart.report_digest())<>3 then raise exception 'Count'; end if;
  if has_table_privilege('authenticated','kryssklart.reports','SELECT,INSERT,UPDATE,DELETE')
     or has_function_privilege('authenticated','kryssklart.report_digest()','EXECUTE')
     or has_table_privilege('service_role','kryssklart.reports','SELECT') then
    raise exception 'Leaked privileges';
  end if;
  update kryssklart.reports set status='reviewed' where kind='letters' and term='B?K' and choice='BOK';
  if (select pending from kryssklart.report_digest())<>1 then raise exception 'Grouping'; end if;
  update kryssklart.reports set created_at=now()-interval '30 days' where kind='clue';
  if (select pending from kryssklart.report_digest())<>0 then raise exception 'Retention'; end if;
  update kryssklart.report_usage set attempts=10;
  begin
    perform public.kryssklart_report('letters','B?K','BOK','',0);
    raise exception 'Report limit missing';
  exception when sqlstate 'PT429' then null;
  end;
  perform public.kryssklart_sok('B?K',0);
end $$;
rollback;
