import re
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT / "site"
PAGES = {"cold": "감기", "headache": "두통", "digestion": "체함", "muscle-pain": "근육통", "rhinitis": "비염"}


def node(expression):
    code = """
const fs = require('fs'), vm = require('vm');
const js = ['answers.js', 'data.js', 'pill.js', 'shelf.js'].map(f => fs.readFileSync('site/' + f, 'utf8')).join('\\n');
console.log(vm.runInNewContext(js + ';' + process.argv[1]));"""
    return subprocess.run(["node", "-e", code, expression], cwd=ROOT, capture_output=True, text=True, check=True).stdout.strip()


class PageTest(unittest.TestCase):
    def test_result_is_in_the_first_html(self):
        for path, symptom in PAGES.items():
            html = (SITE / path / "index.html").read_text()
            first = node(f"SHELF['{symptom}'][0][0]")
            self.assertIn(f">{first}</b>", html)
            self.assertIn("https://www.genrank.com/ko-kr/q/health-otc-", html)
            self.assertIn("출처: GenRank.com", html)
            self.assertNotIn("{{", html)

    def test_every_page_has_its_own_title_description_and_image(self):
        pages = [(SITE / p / "index.html").read_text() for p in ["", *PAGES]]
        for pattern in (r"<title>(.+?)</title>", r'name="description" content="(.+?)"', r'og:image" content="(.+?)"', r'canonical" href="(.+?)"'):
            self.assertEqual(len({re.search(pattern, h)[1] for h in pages}), len(pages), pattern)
        for h in pages:
            image = re.search(r'og:image" content=".+?/shutter-night/(.+?)"', h)[1]
            self.assertTrue((SITE / image).exists(), image)

    def test_pages_are_built_from_the_current_data(self):
        before = {p: p.read_text() for p in SITE.glob("*/index.html")}
        subprocess.run(["node", "tools/build_pages.mjs"], cwd=ROOT, check=True, capture_output=True)
        self.assertEqual(before, {p: p.read_text() for p in before})

    def test_change_since_last_count(self):
        got = node("""changeOf('감기', {prev: {to: '2026-12-27', symptoms: {감기: [['가', 5], ['나', 4]]}},
            symptoms: {감기: {items: [['가', 9], ['나', 4], ['다', 6]]}}})""")
        self.assertEqual(got, "12월 27일 주와 비교: 다 새로 나옴, 가 5→9")
        self.assertEqual(node("changeOf('감기', {symptoms: {}})"), "")


if __name__ == "__main__":
    unittest.main()
