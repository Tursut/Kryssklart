"""Cloudflare and search probes. Never print HTTP bodies, headers, URLs or credentials."""
import hashlib
import http.client
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request

# Change only in the launch or rollback commit. A missing secret never enables public mode.
PUBLIC_SITE = False
PAGES = 'https://kryssklart.pages.dev/'
APEX = 'https://kryssklart.se/'
API = 'https://rzsodspihzluwkgaiywb.supabase.co/rest/v1/rpc/'
AGENT = 'Kryssklart-Health/1.0'
client = Path('web/public/search.js').read_text(encoding='utf8')
KEY = re.search(r"publishableKey = '(sb_publishable_[\w-]+)'", client)[1]


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def fetch(url, payload=None):
    headers = {'User-Agent': AGENT}
    data = None
    if payload is not None:
        headers.update({'apikey': KEY, 'Content-Type': 'application/json'})
        data = json.dumps(payload).encode()
    request = urllib.request.Request(url, data, headers)
    try:
        response = urllib.request.build_opener(NoRedirect).open(request, timeout=10)
    except urllib.error.HTTPError as error:
        if error.code != 404:
            raise
        response = error
    with response:
        return response.status, response.headers, response.read(512_000).decode('utf8')


def site_ok(base, key, revision, read=fetch):
    # A missing secret may never switch the monitor into public mode.
    paths = [('', 404)]
    if not key:
        print('::warning::KRYSSKLART_PREVIEW_PATH missing. Checking root and revision only for this host.')
    elif re.fullmatch(r'[A-Za-z0-9_-]{43}', key):
        paths.extend([(key+'/', 200), (key+'/app.js', 200)])
    else:
        return False
    for path, expected in paths:
        status, headers, body = read(base + path)
        deployed = headers.get('X-Kryssklart-Revision', '')
        if status != expected or not re.fullmatch('[0-9a-f]{40}', deployed):
            return False
        if revision and deployed != revision:
            return False
        if 'noindex' not in [v.strip() for v in headers.get('X-Robots-Tag', '').lower().split(',')]:
            return False
        if headers.get('Referrer-Policy') != 'no-referrer':
            return False
        if not path and key and key in body:
            return False
        if path.endswith('/') and not all(s in body for s in ('id="query"', 'id="pattern"', 'app.js')):
            return False
        if path.endswith('.js') and ('javascript' not in headers.get('Content-Type', '') or not body):
            return False
    return True


def public_site_ok(revision, read=fetch):
    """Probe the canonical host only. Never send or follow a private path."""
    seen = None
    for path in ('', 'app.js'):
        status, headers, body = read(APEX + path)
        deployed = headers.get('X-Kryssklart-Revision', '')
        if status != 200 or not re.fullmatch('[0-9a-f]{40}', deployed):
            return False
        if (revision and deployed != revision) or (seen and deployed != seen):
            return False
        seen = deployed
        if headers.get('Referrer-Policy') != 'no-referrer':
            return False
        if 'noindex' in headers.get('X-Robots-Tag', '').lower():
            return False
        content_type = headers.get('Content-Type', '').lower()
        if path:
            if 'javascript' not in content_type or not body.strip():
                return False
        else:
            required = ('id="query"', 'id="pattern"', 'src="app.js"',
                        f'<link rel="canonical" href="{APEX}">')
            if 'text/html' not in content_type or not all(item in body for item in required):
                return False
            if 'noindex' in body.lower():
                return False
    return True


def website_checks(revision):
    if PUBLIC_SITE:
        return [check('Public homepage', lambda: public_site_ok(revision))]
    key = os.environ.get('KRYSSKLART_PREVIEW_PATH', '')
    checks = [check('Cloudflare Pages', lambda: site_ok(PAGES, key, revision))]
    if os.environ.get('KRYSSKLART_CHECK_APEX') == 'true':
        checks.append(check('Custom domain', lambda: site_ok(APEX, key, revision)))
    return checks


def search_ok(method, payload, expected, read=fetch):
    status, _, body = read(API + method, payload)
    if status != 200:
        return False
    words = json.loads(body)['words']
    return isinstance(words, list) and expected in words


def check(name, probe, pause=time.sleep):
    for attempt in range(2):
        start = time.monotonic()
        try:
            status = 'OK' if probe() else 'Unexpected response'
        except urllib.error.HTTPError as error:
            status = f'HTTP {error.code}'
        except (OSError, ValueError, TypeError, KeyError, http.client.HTTPException):
            status = 'Connection or response error'
        elapsed = time.monotonic() - start
        print(f'{name} attempt {attempt+1}: {status} ({elapsed:.2f}s)', flush=True)
        if status == 'OK':
            return True
        if not attempt:
            pause(15)
    return False


def expected_revision():
    # Allow Pages to finish building the new main revision.
    timestamp = int(subprocess.check_output(['git', 'log', '-1', '--format=%ct']))
    if time.time() - timestamp < 600:
        print('Allowing 10 minutes for deployment. Checking availability only.')
        return None
    return subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip()


if __name__ == '__main__':
    digest = hashlib.sha256('gås runt i mekka'.encode()).hexdigest()
    results = website_checks(expected_revision()) + [
        check('Clue', lambda: search_ok('kryssklart_answers', {'nyckel': digest, 'start_rad': 0}, 'KABA')),
        check('Letters', lambda: search_ok('kryssklart_sok', {'monster': 'B?K', 'start_rad': 0}, 'BOK')),
    ]
    sys.exit(0 if all(results) else 1)
