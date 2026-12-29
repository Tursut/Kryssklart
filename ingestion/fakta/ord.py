"""Build a separate CC BY-SA 4.0 index. Every answer is the original page title in uppercase."""
from collections import defaultdict
import json
from pathlib import Path
import re
import unicodedata

PUBLIC = Path(__file__).resolve().parents[2] / 'database' / 'input'
BAD = re.compile(r'böjning|avledning|gammalstavning|nedsättande|vulgärt|kränkande|ålderdomligt|föråldrat|rasistisk|dialektalt|ovanligt|mindre brukligt|felstavning|variant av|stavning av|stavning för|se även|förkortning för|förkortning av|uttryck för|personnamn|egennamn|dödform', re.I)
START = re.compile(r'^(?:etc|och|eller|som även|men|eftersom|medan|vilket|vilken|vilka|också|bland annat|samt|särskilt|oftast|vanligen|främst|exempelvis|exempel på|jämför|se ovan|denna|detta|dessa|sådan|sådant|sådana|det vill säga|ofta|i synnerhet|speciellt|ibland|även|alltså|som sådan|något av dessa)\b')
END = re.compile(r' (?:som|och|eller|samt|med|till|vilket|för|det|ett|en|av|att|än|genom|om|i|på|vid|från|över|mellan|inom|under|efter|detta|dessa|denna|denne|enligt|viss|vissa|något av|sådan|sådant|sådana|dylikt|typ av|exempelvis|o dyl)$')


def glosses(text, answer):
    if BAD.search(text):
        return
    text = re.sub(r'<ref\b.*?(?:</ref>|/>)', '', text)
    text = re.sub(r'\{\{tagg\|[^{}]*\}\}', '', text)
    text = re.sub(r'\[\[(?:[^\[\]]*\|)?([^\[\]|]+)\]\]', r'\1', text)
    text = unicodedata.normalize('NFC', text.replace("''", '')).lower()
    # Semicolons separate distinct glosses. Avoid interpreting incidental examples as synonyms.
    for portion in text.split(';'):
        part = ' '.join(portion.split()).rstrip('.')
        part = re.sub(r' \((?:[a-zåäö ]{1,32})\)$', '', part)
        parts = part.split(', ')
        if len(parts) > 1 and not all(len(p.split()) <= 3 for p in parts):
            continue
        for key in parts:
            if key.startswith(('det att ', 'en som är ', 'det som är ', 'som nästa')):
                continue
            if not (2 <= len(key.split()) <= 8 and 5 <= len(key) <= 56):
                continue
            if (not re.fullmatch('[a-zåäö]+(?: [a-zåäö]+)+', key)
                or START.search(key) or END.search(key) or answer in key.split()
                or (len(answer) >= 5 and answer in key)
                or re.search(r'\b(?:detta|denna|dessa|ovanstående|nämnda|föregående|vederbörande|sådant|sådan|sådana|dylik|dylikt|liknande)\b', key)):
                continue
            yield key


def build():
    index = defaultdict(set)
    with open('sv.jsonl', encoding='utf8') as f:
        for line in f:
            answer, definitions = json.loads(line)
            for raw in definitions:
                for key in glosses(raw, answer):
                    index[key].add(answer.upper())
    with (PUBLIC / 'wiktionary.js').open('w', encoding='utf8') as out:
        print('''/* Svenska Wiktionarys bidragsgivare, https://sv.wiktionary.org/
Kryssklart har valt ut korta svenska definitioner, tagit bort formatering,
normaliserat texten och vänt på uppslagen. Original och bearbetning under
CC BY-SA 4.0 https://creativecommons.org/licenses/by-sa/4.0/
Varje svar i gemener är artikelns titel på https://sv.wiktionary.org/wiki/
Källa och bygginstruktioner finns i ingestion/fakta. */
export const wiktionary = {''', file=out)
        for key, values in sorted(index.items()):
            print(f'  "{key}":"{" ".join(sorted(values))}",', file=out)
        print('};', file=out)
    print(len(index), 'ordförklaringar för', len(set().union(*index.values())), 'ord')


if __name__ == '__main__':
    build()
