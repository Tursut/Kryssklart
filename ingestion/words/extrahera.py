"""Bygg data.tsv lokalt med SALDOs morfologi och Flex. Se README.md."""
from collections import Counter
import re
import unicodedata
from zipfile import ZipFile

from lxml import etree

WORD_CLASSES = {'nn', 'av', 'vb', 'ab', 'in', 'pp', 'nl', 'pn', 'sn', 'kn', 'al', 'ie'}
WORD = re.compile('[a-zåäö]{1,10}')


def normalize(value):
    return unicodedata.normalize("NFC", value).lower()


def features(element):
    return {f.get('att'): f.get('val') for f in element.iter('feat')}


def saldo():
    words, lemmas = set(), set()
    for _, entry in etree.iterparse('saldom.xml', tag='LexicalEntry',
                                    resolve_entities=False, no_network=True):
        lemma = features(entry[0])
        if lemma['partOfSpeech'] in WORD_CLASSES:
            for form in entry.findall('WordForm'):
                attrs = features(form)
                if attrs['msd'] in ('cm', 'ci', 'c', 'sms') or ':' in attrs['msd']:
                    continue
                word = normalize(attrs['writtenForm'])
                if WORD.fullmatch(word):
                    words.add(word)
                    if word == normalize(lemma['writtenForm']):
                        lemmas.add(word)
        entry.clear()
    return words, lemmas


def flex(words):
    frequencies = Counter()
    with ZipFile('flex.csv.zip') as archive, archive.open('flex.csv') as rows:
        for line in rows:
            text, *values = line.decode('utf8').rstrip('\r\n').split('\t')
            word = normalize(text)
            if word in words:
                frequencies[word] += sum(float(v or '0') for v in values) / 3
    return frequencies


if __name__ == '__main__':
    words, lemmas = saldo()
    freq = flex(words)
    with open('data.tsv', 'w', encoding='utf8', newline='') as output:
        for word in sorted(words):
            print(word.upper(), len(word), int(word in lemmas), round(freq[word], 7),
                  sep='\t', file=output)
    print(f'{len(words)} ordformer, {len(lemmas)} grundformer, {len(freq)} med frekvensdata.')
