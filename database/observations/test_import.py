"""Integration tests. Use only a disposable local PostgreSQL database."""

import copy
import os
import unittest

import psycopg
from psycopg.types.json import Jsonb


def delivery(digest="a", source="demo", local="01/p1/g1"):
    rows = [
        [1, 2, "across", "DJUR", "djur", "RÄV", {}],
        [2, 1, "down", "LJUD", "ljud", "Ö?A", {}],
        [4, 4, "across", "LÅNG", "lång", "ABCDEFGHIJK", {}],
    ]
    return {
        "count": 3,
        "documents": [
            {
                "source": source,
                "edition": "01",
                "sha256": digest * 64,
                "parser": "demo-1",
                "skipped": 0,
                "grids": [{"local": local, "fingerprint": "f" * 64, "rows": rows}],
            }
        ],
    }


class ImportTests(unittest.TestCase):
    def setUp(self):
        if os.getenv("PUZZLE_TEST_DATABASE") != "isolated":
            self.fail("Set PUZZLE_TEST_DATABASE=isolated only in a disposable local database")
        self.conn = psycopg.connect()
        self.addCleanup(self.conn.close)
        self.addCleanup(self.conn.rollback)

    def query(self, sql, args=()):
        return self.conn.execute(sql, args)

    def ingest(self, payload):
        return self.query("select * from puzzle_import.ingest(%s)", (Jsonb(payload),)).fetchone()

    def pairs(self):
        return self.query("select * from puzzle_import.eligible_pairs order by 1,2").fetchall()

    def test_replay_publication_and_withdrawal(self):
        payload = delivery()
        batch, count, new, replay = self.ingest(payload)
        self.assertEqual((count, new, replay), (3, 3, False))
        self.assertEqual(self.ingest(payload), (batch, 3, 0, True))
        self.assertEqual(self.pairs(), [])
        self.query("""insert into puzzle_import.reviews(observation_id,decision,reviewer)
                      select id,'verified','test' from puzzle_import.observations where answer in ('RÄV','Ö?A','ABCDEFGHIJK')""")
        self.assertEqual(self.pairs(), [])
        self.query(
            """insert into puzzle_import.permissions(document_id,rights,basis)
                      select id,'public_index','synthetic' from puzzle_import.documents where batch_id=%s""",
            (batch,),
        )
        self.assertEqual(self.pairs(), [("djur", "RÄV", 1)])
        shared = self.ingest(delivery("b", "reprint", "01/p2/g2"))
        self.assertEqual(shared[2], 0)
        self.query(
            "update puzzle_import.batches set withdrawn_at=now() where batch_id=%s", (shared[0],)
        )
        self.assertEqual(self.pairs(), [("djur", "RÄV", 1)])
        self.assertEqual(self.ingest(payload)[2], 0)
        changed = delivery("c")
        changed["documents"][0]["grids"][0].update(fingerprint="e" * 64)
        changed["documents"][0]["grids"][0]["rows"][0][5] = "KATT"
        conflict = self.ingest(changed)
        self.assertEqual(conflict[2], 1)
        self.assertFalse(self.pairs())
        self.query(
            "update puzzle_import.batches set withdrawn_at=now() where batch_id=%s", (conflict[0],)
        )
        self.assertEqual(self.pairs(), [("djur", "RÄV", 1)])
        self.query(
            """insert into puzzle_import.permissions(document_id,rights,basis)
                      select id,'restricted','withdrawn' from puzzle_import.documents where batch_id=%s""",
            (batch,),
        )
        self.assertFalse(self.pairs())

    def test_frequencies(self):
        payload = delivery()
        second = copy.deepcopy(payload["documents"][0]["grids"][0])
        second.update(local="01/p1/g2", fingerprint="b" * 64)
        second["rows"][1][5] = "ÖRA"
        payload["documents"][0]["grids"].append(second)
        payload["count"] = 6
        batch = self.ingest(payload)[0]
        self.query("""insert into puzzle_import.reviews(observation_id,decision,reviewer)
            select id,'verified','test' from puzzle_import.observations where answer='RÄV'""")
        self.query(
            """insert into puzzle_import.permissions(document_id,rights,basis)
            select id,'public_index','synthetic' from puzzle_import.documents where batch_id=%s""",
            (batch,),
        )
        self.assertEqual(self.pairs(), [("djur", "RÄV", 2)])

    def test_atomic_failure(self):
        payload = delivery()
        payload["count"] = 4
        before = self.query("select count(*) from puzzle_import.batches").fetchone()
        with self.assertRaises(psycopg.errors.RaiseException), self.conn.transaction():
            self.ingest(payload)
        self.assertEqual(
            before, self.query("select count(*) from puzzle_import.batches").fetchone()
        )

    def test_client_roles(self):
        for role in ["anon", "authenticated", "service_role"]:
            self.assertEqual(
                self.query(
                    """select has_schema_privilege(%s,'puzzle_import','usage'),
                    has_function_privilege(%s,'puzzle_import.ingest(jsonb)','execute'),
                    has_table_privilege(%s,'puzzle_import.observations','select')""",
                    (role, role, role),
                ).fetchone(),
                (False, False, False),
            )


if __name__ == "__main__":
    unittest.main()
