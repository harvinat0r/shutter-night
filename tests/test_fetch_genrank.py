import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
from fetch_genrank import QUESTIONS, build, count


def result(slug, cells):
    return {
        "question": {"slug": slug, "text": "질문"},
        "entities": [{"id": "a", "name": "가약"}, {"id": "b", "name": "나약"}],
        "cells_4w": {"from_week": "2026-12-06", "to_week": "2026-12-27", "cells": [
            {"model_id": m, "entity_id": e, "trials": 4, "mentions": n} for m, e, n in cells]},
    }


class FetchTest(unittest.TestCase):
    def test_sums_models_and_drops_rare_names(self):
        got = count(result("q", [("m1", "a", 3), ("m2", "a", 2), ("m1", "b", 3)]))
        self.assertEqual(got["answers"], 8)
        self.assertEqual(got["items"], [["가약", 5]])

    def test_empty_result_is_an_error(self):
        with self.assertRaises(ValueError):
            count(result("q", [("m1", "a", 1)]))

    def test_missing_question_is_an_error(self):
        data = {"meta": {"generated_at": "x"}, "results": [result(QUESTIONS["감기"], [("m1", "a", 4)])]}
        with self.assertRaises(ValueError):
            build(data)


if __name__ == "__main__":
    unittest.main()
