import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))
from fetch_genrank import QUESTIONS, build, count, store_mentions, with_previous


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

    def test_store_mentions_skip_link_titles_and_pharmacy_questions(self):
        def answers(question, *texts):
            return {"question": {"text": question}, "responses": [{"week_start": "w", "response_text": t} for t in texts]}
        texts = ["편의점에서도 팝니다", "[편의점 두통약](https://a.kr/편의점)", "약국에서 사세요"]
        self.assertEqual(store_mentions(answers("추천해 줘", *texts), "w"), [3, 1])
        self.assertIsNone(store_mentions(answers("추천해 줘", *texts), "다른 주"))
        self.assertIsNone(store_mentions(answers("약국에서 살 수 있는 약", *texts), "w"))

    def test_new_week_keeps_the_old_counts(self):
        old = {"to": "2026-12-27", "symptoms": {"감기": {"items": [["가약", 5]]}}}
        new = {"to": "2027-01-03", "symptoms": {}}
        got = with_previous(new, old)
        self.assertEqual(got["prev"], {"to": "2026-12-27", "symptoms": {"감기": [["가약", 5]]}})
        # 같은 주를 다시 받아도 비교 대상은 그대로다
        self.assertEqual(with_previous(new, got)["prev"], got["prev"])
        self.assertNotIn("prev", with_previous(new, {**new}))


if __name__ == "__main__":
    unittest.main()
