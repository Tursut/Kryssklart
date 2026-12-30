"""Public synthetic checks. Never print HTTP bodies, headers or credentials."""
import hashlib
import json
from pathlib import Path
import re
import sys
import time
import urllib.request

SITE = 'https://tursut.github.io/Kryssklart/'
API = 'https://rzsodspihzluwkgaiywb.supabase.co/rest/v1/rpc/'
AGENT = 'Kryssklart-Health/1.0'
client = Path('web/public/search.js').read_text(encoding='utf8')
KEY = re.search(r"publishableKey = '(sb_publishable_[\w-]+)'", client)[1]


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def fetch(url, payload):
    headers = {'User-Agent': AGENT}
    data = None
    if payload is not None:
        headers.update({'apikey': KEY, 'Content-Type': 'application/json'})
        data = json.dumps(payload).encode()
    request = urllib.request.Request(url, data, headers)
    with urllib.request.build_opener(NoRedirect).open(request, timeout=10) as response:
        return response.read(512_000).decode('utf8')


def check(name, url, payload, expected, read=fetch, pause=time.sleep):
    for attempt in range(2):
        start = time.monotonic()
        try:
            body = read(url, payload)
            if payload is None:
                valid = all(marker in body for marker in ('id="query"', 'id="pattern"', 'app.js'))
            else:
                words = json.loads(body)['words']
                valid = isinstance(words, list) and expected in words
            status = 'OK' if valid else 'Unexpected response'
        except urllib.error.HTTPError as error:
            status = f'HTTP {error.code}'
        except (OSError, ValueError, TypeError, KeyError):
            status = 'Connection or response error'
        elapsed = time.monotonic() - start
        print(f'{name} attempt {attempt+1}: {status} ({elapsed:.2f}s)', flush=True)
        if status == 'OK':
            return True
        if not attempt:
            pause(15)
    return False


if __name__ == '__main__':
    digest = hashlib.sha256('gås runt i mekka'.encode()).hexdigest()
    results = [
        check('Pages', SITE, None, None),
        check('Clue', API+'kryssklart_answers', {'nyckel': digest, 'start_rad': 0}, 'KABA'),
        check('Letters', API+'kryssklart_sok', {'monster': 'B?K', 'start_rad': 0}, 'BOK'),
    ]
    sys.exit(0 if all(results) else 1)
