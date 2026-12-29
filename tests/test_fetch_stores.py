import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from fetch_stores import drop_far, region_name, store, to_wgs84


class StoreTest(unittest.TestCase):
    def test_coordinates(self):
        # 광주시 신만로 7. 원점은 경도 127.0029, 위도 38도이고 데이텀 차이만큼만 움직인다
        lat, lng = to_wgs84(200000, 500000)
        self.assertAlmostEqual(lat, 38.0027, places=2)
        self.assertAlmostEqual(lng, 127.0008, places=2)

    def test_store_hides_mobile_and_bad_coordinates(self):
        row = {"BPLC_NM": "씨유  시험점", "ROAD_NM_ADDR": "서울특별시 중구 시험로 1", "CRD_INFO_X": "", "TELNO": "010-1234-5678"}
        self.assertEqual(store(row), ["씨유 시험점", "서울특별시 중구 시험로 1", None, None, ""])
        self.assertEqual(store({**row, "TELNO": "02-123-4567"})[4], "021234567")

    def test_region_name(self):
        self.assertEqual(region_name([["", "세종특별자치시 한누리대로 1"]]), ("세종특별자치시", ""))
        self.assertEqual(region_name([["", "경기도 하남시 신장로 1"]]), ("경기도", "하남시"))

    def test_drop_far(self):
        rows = [["", "", 37.5, 127.0, ""], ["", "", 37.51, 127.0, ""], ["", "", 34.0, 127.0, ""]]
        drop_far(rows)
        self.assertEqual([r[2] for r in rows], [37.5, 37.51, None])

    def test_published_files(self):
        index = json.loads((ROOT / "site/stores/index.json").read_text())
        self.assertGreater(len(index["regions"]), 220)
        names = [(r[1], r[2]) for r in index["regions"]]
        self.assertEqual(len(names), len(set(names)))
        for code, _, _, n, _ in index["regions"]:
            stores = json.loads((ROOT / f"site/stores/{code}.json").read_text())
            self.assertEqual(len(stores), n)
            self.assertFalse([s for s in stores if s[4].startswith("01")])


if __name__ == "__main__":
    unittest.main()
