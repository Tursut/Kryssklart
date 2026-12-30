"""Disposable PostgreSQL fixture only. No outbound mail."""
from pathlib import Path
import sys
from unittest.mock import patch
import psycopg

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'monitoring'))
from reports import notify

settings = dict(SMTP_FROM='test@example.invalid', REPORT_OWNER='owner@example.invalid',
                SMTP_HOST='localhost', SMTP_USER='test', SMTP_PASSWORD='test')
with psycopg.connect() as db, patch('reports.smtplib.SMTP_SSL') as smtp:
    if db.execute("select inet_server_addr() is null and not exists (select from kryssklart.reports)").fetchone() != (True,):
        raise RuntimeError('Requires an empty local fixture over a Unix socket')
    notify(db, settings)
    smtp.assert_not_called()
    db.execute('set local role anon')
    assert db.execute("select public.kryssklart_report('letters','B?K','BOK','PRIVATE',0)").fetchone() == (True,)
    db.execute('reset role')
    notify(db, settings)
    mail = smtp.return_value.__enter__.return_value
    mail.send_message.assert_called_once()
    message = mail.send_message.call_args.args[0]
    oid = db.execute("select 'kryssklart.reports'::regclass::oid").fetchone()[0]
    body = message.get_content()
    assert message['To'] == settings['REPORT_OWNER']
    assert f'/editor/{oid}?schema=kryssklart' in body and 'rapporter: 1' in body
    assert all(value not in body for value in ('B?K', 'BOK', 'PRIVATE'))
    db.execute("update kryssklart.reports set status='corrected' where note='PRIVATE' and choice='BOK'")
    notify(db, settings)
    mail.send_message.assert_called_once()
