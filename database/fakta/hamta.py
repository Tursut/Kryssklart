"""Download open inputs in the working directory. Reuse existing snapshots unless --refresh."""
import argparse
import bz2
import json
from pathlib import Path
import subprocess
import time
from urllib.parse import urlencode

HERE = Path(__file__).resolve().parent
AGENT = 'Kryssklart/1.0 (https://github.com/Tursut/Kryssklart; Swedish crossword facts)'


def verify(file, source):
    if source == 'sv':
        with bz2.open(file) as data:
            if b'<mediawiki' not in data.read(512):
                raise ValueError('Inte en Wikimedia-export')
            while data.read(1024 * 1024):
                pass
        return
    response = json.loads(file.read_text(encoding='utf8'))
    rows = response['prizes'] if source == 'prize' else response['results']['bindings']
    if not rows:
        raise ValueError(f'Tomt svar från {source}')


def download(name, url, refresh):
    out = Path('sv.xml.bz2' if name == 'sv' else name + '.json')
    if not refresh and out.exists():
        verify(out, name)
        return
    tmp = out.with_suffix(out.suffix + '.part')
    print(f'Hämtar {out}', flush=True)
    subprocess.run(['curl', '-fsSL', '--max-time', '240', '--retry', '2',
                    '--retry-delay', '10', '-A', AGENT, '-o', str(tmp), url], check=True)
    verify(tmp, name)
    tmp.replace(out)


if __name__ == '__main__':
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('--refresh', action='store_true')
    refresh = args.parse_args().refresh
    download('sv', 'https://dumps.wikimedia.org/svwiktionary/latest/svwiktionary-latest-pages-articles.xml.bz2', refresh)
    download('prize', 'https://api.nobelprize.org/v1/prize.json', refresh)
    for path in sorted(HERE.glob('*.rq')):
        query = urlencode({'query': path.read_text(encoding='utf8'), 'format': 'json'})
        download(path.stem, 'https://query.wikidata.org/sparql?' + query, refresh)
        if refresh:
            time.sleep(3)
