"""Generate compact tables of facts. Run in the directory containing the query responses."""
from collections import defaultdict
from pathlib import Path
import json
import re
import unicodedata

PUBLIC = Path(__file__).resolve().parents[2] / 'database' / 'input'
facts = defaultdict(lambda: defaultdict(set))


def rows(source, *fields):
    data = json.loads(Path(source + '.json').read_text(encoding='utf8'))['results']['bindings']
    if not data:
        raise ValueError(f'Tomt svar från {source}')
    for row in data:
        yield tuple(row[k]['value'] for k in fields)


def answer(text):
    text = re.sub(r"[ '’.-]", '', text.upper()).translate(str.maketrans('ØŁĐ', 'ÖLD'))
    text = re.sub('[^A-ZÅÄÖ]', lambda m: unicodedata.normalize('NFD', m[0])[0], text)
    return text if re.fullmatch('[A-ZÅÄÖ]{2,10}', text) else None


def surname(name):
    overrides = {
        'Harry Marinson': 'MARTINSON',
        'Niklas Natt och Dag': 'NATTOCHDAG',
        'Miguel de Cervantes': 'CERVANTES',
        'Honoré de Balzac': 'BALZAC',
        'Jules Verne': 'VERNE',
        'Jean de La Fontaine': 'LAFONTAINE',
    }
    if name in overrides:
        return overrides[name]
    parts = name.split()
    if not parts or parts[-1].strip('.').lower() in {'jr', 'sr', 'ii', 'iii', 'iv', 'd:y', 'd:ä'}:
        parts = parts[:-1]
    if not parts or any(c in name for c in '(),&/0123456789'):
        return None
    if len(parts) > 1 and parts[-2].lower() in {'de','du','von','van','la','del','di','le','af','da','den','der','el'}:
        # Keep the conventional particle as part of the name in this table.
        return answer(''.join(parts[-2:]))
    return answer(parts[-1])


def label(text):
    text = unicodedata.normalize('NFC', text).lower()
    text = re.sub(r'\s+\((?:film|bok|roman|album|musikal|tv-serie|dikt|novell|låt|sång|pjäs)(?:,? \d{4})?\)$', '', text)
    text = text.translate(str.maketrans({'’':"'",'–':'-', '—':'-', '”':'', '“':'', '"':''}))
    return ' '.join(text.split()).strip(' ?!.,')


def add(kind, key, value):
    key = label(key)
    if (not value or not 2 <= len(key) <= 68 or not re.search('[a-zåäö0-9]', key)
            or re.search('[()<>|{}\\\\]', key) or answer(key) == value):
        return
    facts[kind][key].add(value)


def culture():
    for source in ('filmer', 'filmer_sv', 'romaner'):
        for title, person in rows(source, 'titel', 'namn'):
            add('author' if source == 'romaner' else 'director', title, surname(person))
    for line in Path(__file__).with_name('komplement.tsv').read_text(encoding='utf8').splitlines():
        if line and not line.startswith('#'):
            kind, key, word = line.split('\t')
            if kind not in ('album', 'director', 'author') or answer(word) != word:
                raise ValueError(line)
            add(kind, key, word)
    for title, performer in rows('musik', 'titel', 'namn'):
        if not re.search(r'[&/,+]', performer):
            add('album', title, answer(performer.removeprefix('The ')))
    for prize in json.loads(Path('prize.json').read_text(encoding='utf8'))['prizes']:
        year = prize['year']
        if not 1901 <= int(year) <= 2025:
            continue
        for winner in prize.get('laureates', []):
            family = re.sub(r' (?:Jr|Sr)\.?$', '', winner.get('surname', ''))
            add(prize['category'], year, answer(family))


def places():
    for town, river in rows('floder', 'ort', 'flod'):
        if river.startswith('River ') or river.endswith(' River'):
            continue
        add('river', town, answer(river))
        add('city', river, answer(town))
    for town, municipality in rows('sverige', 'tatort', 'kommun'):
        if not municipality.endswith(' kommun') or ' och ' in town:
            continue
        part = municipality.removesuffix(' kommun')
        if part.casefold() not in {town.casefold(), town.casefold() + 's'}:
            add('town', municipality, answer(town))


def save():
    with (PUBLIC / 'facts.js').open('w', encoding='utf8') as out:
        print('/* Wikidata and NobelPrize.org (CC0), normalized and supplemented by Kryssklart. See ingestion/fakta. */', file=out)
        print('export const facts = {', file=out)
        for group, index in sorted(facts.items()):
            # Skip ambiguous titles and long, hard-to-rank lists of places.
            limit = 16 if group in ('town','city') else 5
            print(f'  {group}: {{', file=out)
            kept = 0
            for key, words in sorted(index.items()):
                if len(words) > limit:
                    continue
                print(f'    {json.dumps(key, ensure_ascii=False)}:"{" ".join(sorted(words))}",', file=out)
                kept += 1
            print('  },', file=out)
            print(group, kept)
        print('};', file=out)


if __name__ == '__main__':
    culture()
    places()
    save()
