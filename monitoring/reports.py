"""Private scheduled job. Never run this in the public workflow."""
from email.message import EmailMessage
import os
import smtplib
import ssl
import sys


def notify(connection, settings):
    with connection.cursor() as cursor:
        cursor.execute("select pending, table_id from kryssklart.report_digest()")
        pending, table_id = cursor.fetchone()
    # Expiry must commit even when mail delivery fails.
    connection.commit()
    if not pending:
        return
    message = EmailMessage()
    message['From'] = settings['SMTP_FROM']
    message['To'] = settings['REPORT_OWNER']
    message['Subject'] = 'Kryssklart – felrapporter att granska'
    url = f'https://supabase.com/dashboard/project/rzsodspihzluwkgaiywb/editor/{table_id}?schema=kryssklart'
    message.set_content(f'Antal ogranskade rapporter: {pending}\nÖppna den privata kön i Supabase:\n{url}\n')
    with smtplib.SMTP_SSL(settings['SMTP_HOST'], 465, context=ssl.create_default_context(), timeout=20) as mail:
        mail.login(settings['SMTP_USER'], settings['SMTP_PASSWORD'])
        mail.send_message(message)


if __name__ == '__main__':
    import psycopg
    try:
        with psycopg.connect(service=os.environ['PGSERVICE'], connect_timeout=10) as db:
            notify(db, os.environ)
    except Exception:
        sys.exit('Private report job failed. Check database access, expiry and mail delivery.')
