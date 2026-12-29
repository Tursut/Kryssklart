"""Synthetic import checks. Run only on the disposable search fixture."""
from io import BytesIO
import unittest

import psycopg

from inflections import digest, refresh


def xml(*entries):
    parts = ['<Lexicon>']
    for base, pos, forms in entries:
        parts.append(f'<LexicalEntry><Lemma><feat att="writtenForm" val="{base}"/>'
                     f'<feat att="partOfSpeech" val="{pos}"/></Lemma>')
        for tag, word in forms:
            parts.append(f'<WordForm><feat att="writtenForm" val="{word}"/>'
                         f'<feat att="msd" val="{tag}"/></WordForm>')
        parts.append('</LexicalEntry>')
    return BytesIO((''.join(parts) + '</Lexicon>').encode())


class TestImport(unittest.TestCase):
    def test_adjectives(self):
        forms = [('pos indef sg n nom', 'åvt', 'övt'),
                 ('pos indef pl nom', 'åva', 'öva'),
                 ('pos def pl nom', 'åva', 'öva'),
                 ('komp nom', 'åvare', 'övre'),
                 ('super indef nom', 'åvast', 'övst'),
                 ('super def no_masc nom', 'åvaste', 'övsta')]
        stream = xml(
            ('åv', 'av', [(tag, a) for tag, a, _ in forms] + [('pos def sg masc nom', 'åve')]),
            ('öv', 'av', [(tag, b) for tag, _, b in forms]),
            ('äv', 'av', []),
            ('yv', 'av', [('komp nom', 'yvare')]),
        )
        with psycopg.connect() as db:
            try:
                # Only the first three form a triangle. The isolated pair is uncertain.
                for a, b in [('åv', 'öv'), ('öv', 'åv'), ('åv', 'äv'), ('äv', 'åv'),
                             ('öv', 'äv'), ('äv', 'öv'), ('yv', 'åv'), ('åv', 'yv')]:
                    db.execute("insert into kryssklart.dictionary values (%s,%s,'synlex')",
                               (digest(a), b.upper()))
                refresh(db, stream, 10)
                db.execute('set local role anon')
                for _, a, b in forms:
                    for clue, answer in [(a, b), (b, a)]:
                        result = db.execute('select public.kryssklart_answers(%s,0)',
                                            (digest(clue),)).fetchone()[0]
                        self.assertEqual(result['words'], [answer.upper()])
            finally:
                db.rollback()

    def test_verbs(self):
        from inflections import analyze, generate
        entries = xml(
            ('åpa', 'vb', [('sup aktiv', 'åpat'), ('pret ind aktiv', 'åpade')]),
            ('åpa', 'nn', []),
            ('öba', 'vb', [('sup aktiv', 'öbit'), ('pres ind aktiv', 'öber')]),
            ('äca', 'vb', [('sup aktiv', 'äcit')]),
            ('äca', 'nn', []),
        )
        analysis = analyze(entries, {'åpa', 'öba', 'äca'})
        result = set(generate([('åpa', 'öba'), ('åpa', 'äca')], analysis))
        self.assertEqual(result, {(digest('åpat'), 'ÖBIT'), (digest('öbit'), 'ÅPAT')})

    def test_lookup(self):
        with psycopg.connect() as db:
            try:
                # A reversible pair with different plural patterns and a one-way edge.
                for a, b in [('åpa', 'öb'), ('öb', 'åpa'), ('åpa', 'äc')]:
                    db.execute("insert into kryssklart.dictionary values (%s,%s,'synlex')",
                               (digest(a), b.upper()))
                source = xml(
                    ('åpa', 'nn', [('pl def nom', 'åporna'), ('sg def nom', 'åpan')]),
                    ('öb', 'nn', [('pl def nom', 'öbarna'), ('sg def nom', 'öben')]),
                    ('äc', 'nn', [('pl def nom', 'äcarna')]),
                    ('åpan', 'vb', [('imper', 'åpan')]),
                    ('åpa', 'vb', [('sup aktiv', 'åpat')]),
                    ('öb', 'av', []),
                )
                refresh(db, source, 2)
                db.execute('set local role anon')
                for clue, expected in [('åporna', ['ÖBARNA']), ('öbarna', ['ÅPORNA']),
                                       ('åpan', []), ('öben', []), ('åpat', []), ('äcarna', [])]:
                    result = db.execute('select public.kryssklart_answers(%s,0)',
                                        (digest(clue),)).fetchone()[0]
                    self.assertEqual(result['words'], expected)
            finally:
                db.rollback()


if __name__ == '__main__':
    unittest.main()
