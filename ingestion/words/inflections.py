"""Build private noun, verb and adjective lookups from a SALDO stream and reciprocal Synlex rows."""
import argparse
from collections import defaultdict
from hashlib import sha256
import re
import sys

from lxml import etree
import psycopg

from extrahera import features, normalize

WORD = re.compile('[a-zåäö]{1,21}')
TAGS = {
    'nn': {'sg def nom', 'pl indef nom', 'pl def nom'},
    'av': {
        'pos indef sg n nom', 'pos indef pl nom', 'pos def pl nom',
        'pos def sg no_masc nom', 'pos def sg masc nom', 'komp nom',
        'super indef nom', 'super def no_masc nom', 'super def masc nom',
    },
    'vb': {'pres ind aktiv', 'pret ind aktiv', 'sup aktiv'},
}


def digest(word):
    return sha256(word.encode('utf8')).hexdigest()


def base_pairs(rows):
    edges = set(rows)
    names = {digest(word): word for _, word in edges}
    for key, right in edges:
        left = names.get(key)
        if left and left < right and (digest(right), left) in edges:
            yield left, right


def analyze(stream, wanted):
    # A surface spelling can belong to several lemmas or word classes.
    owners = {}
    classes = defaultdict(set)
    forms = defaultdict(lambda: defaultdict(set))
    for _, entry in etree.iterparse(stream, tag='LexicalEntry', resolve_entities=False, no_network=True):
        lemma = features(entry[0])
        base = normalize(lemma['writtenForm'])
        pos = lemma['partOfSpeech']
        identity = (base, pos)
        if WORD.fullmatch(base):
            if base in wanted:
                classes[base].add(pos)
            for form in entry.iterfind('WordForm'):
                attrs = features(form)
                tag = attrs['msd']
                if ':' in tag or tag in ('cm', 'ci', 'c', 'sms'):
                    continue
                word = normalize(attrs['writtenForm'])
                if not WORD.fullmatch(word):
                    continue
                if owners.setdefault(word, identity) != identity:
                    owners[word] = None
                if base in wanted and tag in TAGS.get(pos, ()):
                    forms[base][tag].add(word)
        entry.clear()
        if entry.getprevious() is not None:
            del entry.getparent()[0]
    return classes, forms, owners


def generate(pairs, analyses):
    classes, forms, owners = analyses
    # Require independent support for the meaning of an adjective pair.
    # A shared neighbor never creates a new base edge.
    neighbors = defaultdict(set)
    for a, b in pairs:
        if classes[a] & classes[b] == {'av'}:
            neighbors[a].add(b)
            neighbors[b].add(a)
    for a, b in pairs:
        shared = classes[a] & classes[b]
        if len(shared) != 1:
            continue
        pos = next(iter(shared))
        if pos == 'av' and neighbors[a].isdisjoint(neighbors[b]):
            continue
        for tag in TAGS.get(pos, ()):
            left, right = forms[a][tag], forms[b][tag]
            if len(left) != 1 or len(right) != 1:
                continue
            x, y = next(iter(left)), next(iter(right))
            if x == y or x == a or y == b:
                continue
            if owners.get(x) != (a, pos) or owners.get(y) != (b, pos):
                continue
            yield digest(x), y.upper()
            yield digest(y), x.upper()


def refresh(db, stream, expected):
    def source():
        return {(key, word.lower()) for key, word in db.execute(
            "select digest, answer from kryssklart.dictionary where source='synlex'")}

    original = source()
    pairs = list(base_pairs(original))
    analyses = analyze(stream, {w for pair in pairs for w in pair})
    rows = sorted(set(generate(pairs, analyses)))
    if not rows:
        raise ValueError('No matching forms')
    db.execute('create temporary table proposed (digest text, answer text) on commit drop')
    with db.cursor().copy('copy proposed from stdin') as copy:
        for row in rows:
            copy.write_row(row)
    db.execute('lock table kryssklart.dictionary in share row exclusive mode')
    if source() != original:
        raise ValueError('Synlex changed during analysis')
    db.execute("delete from kryssklart.dictionary where source='inflection'")
    result = db.execute("""
        insert into kryssklart.dictionary (digest, answer, source)
        select p.digest, p.answer, 'inflection' from proposed p
        where not exists (select from kryssklart.dictionary d
                          where d.digest=p.digest and d.answer=p.answer)
    """)
    count = result.rowcount
    print(f'{len(pairs)} reciprocal pairs, {count} inferred rows')
    if expected is None:
        db.rollback()
        print('Preview rolled back')
    elif count != expected or count < 1:
        raise ValueError('Unexpected row count, rolling back')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apply-count', type=int, help='commit only this reviewed number of rows')
    args = parser.parse_args()
    with psycopg.connect() as conn:
        refresh(conn, sys.stdin.buffer, args.apply_count)
