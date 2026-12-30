import json
import shutil
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from fetch_pharmacies import phone, slot, split_address


class PharmacyTest(unittest.TestCase):
    def test_slot(self):
        self.assertEqual(slot("0900", "1830"), [540, 1110])
        self.assertEqual(slot("0900", "2500"), [540, 1500])
        self.assertEqual(slot("0900", "0100"), [540, 1500])
        self.assertEqual(slot("2000", "0730"), [1200, 1890])
        self.assertEqual(slot("0000", "2400"), [0, 1440])
        for bad in (("0900", "0800"), ("0900", "0900"), (None, None)):
            self.assertEqual(slot(*bad), 0)

    def test_phone_and_address(self):
        self.assertEqual(phone("02-418-1401"), "024181401")
        self.assertEqual(phone("010-1234-5678"), "")
        self.assertEqual(split_address("광주 북구 가로 1"), ("전남광주통합특별시", "북구", "북구 가로 1"))
        self.assertEqual(split_address("세종특별자치시 가온로 1")[1], "")

    def test_published_files(self):
        regions = json.loads((ROOT / "site/pharmacies/index.json").read_text())["regions"]
        self.assertGreater(sum(r[3] for r in regions), 24000)
        for code, _, _, n, _ in regions:
            rows = json.loads((ROOT / f"site/pharmacies/{code}.json").read_text())
            self.assertEqual(len(rows), n)
            self.assertFalse([r for r in rows if r[4].startswith("01") or len(r[5]) != 8])

    @unittest.skipUnless(shutil.which("node"), "node가 없음")
    def test_open_now(self):
        week = [[540, 1110]] * 5 + [[540, 840], 0, 0]
        late = [[540, 1500]] * 7 + [0]
        allday = [[0, 1440]] * 8
        cases = [
            (week, "2026-12-30T18:00", 1110, "오후 6시 30분까지"),
            (week, "2026-12-30T18:30", None, None),
            (week, "2027-01-02T13:59", 840, "오후 2시까지"),
            (week, "2027-01-03T12:00", None, None),
            (week, "2027-01-01T12:00", None, None),  # 금요일이지만 공휴일
            (late, "2026-12-30T23:00", 1500, "새벽 1시까지"),
            (late, "2026-12-31T00:30", 60, "새벽 1시까지"),
            (late, "2027-01-01T00:30", 60, "새벽 1시까지"),  # 전날 밤에서 이어진 시간
            (late, "2027-01-02T00:30", None, None),
            (allday, "2027-01-01T03:00", 2880, "24시간"),
        ]
        code = ("const {openUntil,untilText}=require('./site/hours.js');const c=JSON.parse(process.argv[1]);"
                "console.log(JSON.stringify(c.map(([h,t])=>{const u=openUntil(h,Date.parse(t+':00+09:00'));return [u,u==null?null:untilText(u)]})))")
        out = subprocess.run(["node", "-e", code, json.dumps(cases)], cwd=ROOT, capture_output=True, text=True, check=True).stdout
        self.assertEqual(json.loads(out), [[c[2], c[3]] for c in cases])


if __name__ == "__main__":
    unittest.main()
