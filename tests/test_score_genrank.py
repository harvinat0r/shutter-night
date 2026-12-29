"""Tests for tools/score_genrank.py.

The first three cases replay vote counts published on GenRank work pages
(2026-12-27) and must reproduce the official first-round scores.
"""
import json
import subprocess
import sys
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

REPO = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO / "tools"))
import score_genrank as sg  # noqa: E402

TRACKS = json.loads(sg.CRITERIA.read_text(encoding="utf-8"))["tracks"]


def judges(track, votes=None, default=None):
    """Build judges so that condition c is met by the first votes[c] seats."""
    n = len(track["seats"])
    default = n if default is None else default
    votes = votes or {}
    return [{
        "seat": seat,
        "gates": {g["id"]: True for g in track["gates"]},
        "conditions": {c["id"]: {"met": k < votes.get(c["id"], default), "reason": "r"}
                       for i in track["items"] for c in i["conditions"]},
    } for k, seat in enumerate(track["seats"])]


class PublishedScores(unittest.TestCase):
    def test_dev_0463(self):
        t = TRACKS["dev"]
        self.assertEqual(sg.score_panel(t, judges(t, {"D7a": 5, "D8c": 5}))["first_round"], 78.7)

    def test_dev_0784(self):
        t = TRACKS["dev"]
        met = {"D2a": 5, "D2b": 5, "D3b": 6, "D4a": 3, "D4b": 6, "D5c": 1, "D6a": 6, "D6b": 2,
               "D7b": 6, "D7c": 6, "D8a": 6, "D8b": 2, "D8c": 6}
        p = sg.score_panel(t, judges(t, met, default=0))
        self.assertEqual(p["first_round"], 28.5)
        self.assertEqual(p["items"]["D2"], 4.2)

    def test_video_0260(self):
        t = TRACKS["video"]
        p = sg.score_panel(t, judges(t, {"V2c": 2, "V4c": 2, "V6c": 2, "V6d": 2}))
        self.assertEqual(p["first_round"], 74.6)
        self.assertEqual(p["per_judge"]["Gemini"], 64)


class Totals(unittest.TestCase):
    def setUp(self):
        self.t = TRACKS["dev"]
        self.full = {"scores": {i["id"]: 4 for i in self.t["items"]}}

    def test_points_sum_to_ten(self):
        for t in TRACKS.values():
            for i in t["items"]:
                self.assertEqual(sum(c["points"] for c in i["conditions"]), 10, i["id"])

    def test_perfect_is_100(self):
        for t in TRACKS.values():
            p = sg.score_panel(t, judges(t))
            ceo = {"scores": {i["id"]: 4 for i in t["items"]}}
            full = {s["id"]: 10 for s in t["spread"]}
            f = sg.final_score(t, p, ceo, full)
            self.assertEqual((f["ai"], f["ceo"], f["total"]), (60, 40, 100))

    def test_missing_spread_gives_range(self):
        f = sg.final_score(self.t, sg.score_panel(self.t, judges(self.t)), self.full, None)
        self.assertEqual(f["total"], 100)
        self.assertEqual(f["total_range"], [80, 100])

    def test_injection_majority_zeroes(self):
        js = judges(self.t)
        for j in js[:4]:
            j["injection"] = True
        self.assertEqual(sg.final_score(self.t, sg.score_panel(self.t, js), self.full, None)["total"], 0)

    def test_prelim_needs_four_of_six(self):
        js = judges(self.t)
        for j in js[:2]:
            j["gates"]["GD5"] = False
        self.assertTrue(sg.score_panel(self.t, js)["passed"])
        js[2]["gates"]["GD1"] = False
        self.assertFalse(sg.score_panel(self.t, js)["passed"])

    def test_bad_input_rejected(self):
        js = judges(self.t)
        with self.assertRaises(SystemExit):
            sg.score_panel(self.t, js[:5])
        del js[0]["conditions"]["D1a"]
        with self.assertRaises(SystemExit):
            sg.score_panel(self.t, js)
        bad = {"scores": {**self.full["scores"], "D1": 5}}
        with self.assertRaises(SystemExit):
            sg.final_score(self.t, sg.score_panel(self.t, judges(self.t)), bad, None)

    def test_cli_report(self):
        with TemporaryDirectory() as d:
            for k, j in enumerate(judges(self.t, {"D1c": 0})):
                Path(d, f"judge-{k}.json").write_text(json.dumps(j), encoding="utf-8")
            Path(d, "ceo.json").write_text(json.dumps(self.full), encoding="utf-8")
            out = subprocess.run([sys.executable, str(REPO / "tools" / "score_genrank.py"), d, "--track", "dev",
                                  "--prev", d], capture_output=True, encoding="utf-8", check=True).stdout
        self.assertIn("1차 점수: 75.0 / 80", out)
        self.assertIn("+5.0 `D1c`", out)
        self.assertIn("이전 대비: 1차 +0.0, 최종 +0.0", out)


if __name__ == "__main__":
    unittest.main()
