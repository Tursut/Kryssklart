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
