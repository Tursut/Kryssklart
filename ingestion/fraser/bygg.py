"""Generate two independent, static clue indexes. Run from the downloads directory."""
from collections import defaultdict
from html import unescape
import json
from pathlib import Path
import re
import unicodedata
import xml.etree.ElementTree as ET

HERE = Path(__file__).resolve().parent
PUBLIC = HERE.parents[1] / 'database' / 'input'
ANS = re.compile(r'[A-ZÅÄÖ]{1,10}')
INDEX = defaultdict(list)
DEFS = defaultdict(list)


def clean(text):
    return ' '.join(unicodedata.normalize('NFC', text).lower().split()).strip(' ”“"?!.,')


def add(index, phrase, answer):
    key = clean(phrase)
    if not ANS.fullmatch(answer) or not key or len(key) > 120 or key == answer.lower():
        raise ValueError((key, answer))
    if answer not in index[key]:
        index[key].append(answer)


def save(name, index, notice):
    # JSON string quoting is also valid JS. Escape '<' for inline offline builds.
    with (PUBLIC / f'{name}.js').open('w', encoding='utf8') as out:
        print(f'/* {notice} */\nexport const {name} = {{', file=out)
        for key in sorted(index):
            label = json.dumps(key, ensure_ascii=False).replace('<', '\\u003c')
            print(f'  {label}:"{" ".join(index[key])}",', file=out)
        print('};', file=out)
    print(name, len(index), 'uppslag,', sum(map(len, index.values())), 'kopplingar')


def read_wikidata(filename, *fields):
    data = json.loads(Path(filename).read_text(encoding='utf8'))
    for row in data['results']['bindings']:
        yield (row[field]['value'] for field in fields)


def facts():
    for line in (HERE/'egna.tsv').read_text(encoding='utf8').splitlines():
        if line and not line.startswith('#'):
            answer, variants = line.split('\t')
            for variant in variants.split('|'):
                add(INDEX, variant, answer)

    # Exclude historical entities and ambiguous or contested entries from this sample.
    excluded = {'Estado Novo', 'Kejsardömet Ryssland', 'Kungariket Rumänien',
                'Kungariket Storbritannien', 'Polsk-litauiska samväldet', 'Populistperioden',
                'Nauru', 'Israel', 'Palestina', 'Sri Lanka', 'Jemen', 'Kosovo', 'Taiwan'}
    for land, city in read_wikidata('capitals.json', 'land', 'stad'):
        if land in excluded:
            continue
        land = land.removeprefix('Konungariket ').replace('Swaziland', 'Eswatini')
        city = {'Washington, D.C.': 'Washington', 'Santiago de Chile': 'Santiago'}.get(city, city)
        answer = re.sub(r"[ ’'-]", '', city.upper())
        answer = re.sub(r'[^A-ZÅÄÖ]', lambda m: unicodedata.normalize('NFD', m[0])[0], answer)
        if not ANS.fullmatch(answer) or land == city:
            continue
        possessive = land + (':s' if land == 'USA' else '' if land.endswith(('s','x','z')) else 's')
        for key in (f'huvudstad i {land}', f'huvudstaden i {land}', f'{possessive} huvudstad'):
            add(INDEX, key, answer)

    for name, symbol, n in read_wikidata('elements.json', 'namn', 'symbol', 'nummer'):
        if not 1 <= int(n) <= 118:
            continue
        for key in (f'kemiskt tecken för {name}', f'kemisk beteckning för {name}', f'tecken för {name}'):
            add(INDEX, key, symbol.upper())
        if ANS.fullmatch(name.upper()):
            for key in (f'har atomnummer {n}', f'atomnummer {n}', f'har beteckningen {symbol}'):
                add(INDEX, key, name.upper())


def definitions():
    # Keep the dictionary adaptation separate under its original share-alike licence.
    root = ET.parse('folkets_sv_en_public.xml').getroot()
    if not root.get('license', '').endswith('/by-sa/2.5/'):
        raise ValueError('Kontrollera licensen för Folkets lexikon')
    for word in root.findall('word'):
        answer = word.get('value', '').replace('|', '').upper()
        if not ANS.fullmatch(answer) or word.get('lang') != 'sv':
            continue
        for definition in word.findall('definition'):
            text = unescape(definition.get('value', ''))
            # Split independent readings, preserving qualifiers in parentheses.
            for part in re.split(r'[,;]', text):
                key = clean(part)
                if (not 2 <= len(key.split()) <= 9 or not re.fullmatch('[a-zåäö0-9 -]+', key)
                    or key.endswith((' och', ' eller', ' som', ' av', ' för', ' med', ' i', ' på'))
                    or answer.lower() in key.split()):
                    continue
                add(DEFS, key, answer)


if __name__ == '__main__':
    facts()
    definitions()
    save('phrases', INDEX, 'Kryssklart. Egna ledtrådar samt fakta från Wikidata (CC0). Se ingestion/fraser.')
    save('definitions', DEFS, '''Folkets lexikon, KTH och bidragsgivare, svensk-engelska utgåvan 2024-12-14.
https://folkets-lexikon.csc.kth.se/folkets/folkets_sv_en_public.xml
Urval, normalisering och omvänd indexering av Kryssklart. Källan och denna bearbetning
är licensierade under CC BY-SA 2.5 https://creativecommons.org/licenses/by-sa/2.5/''')
