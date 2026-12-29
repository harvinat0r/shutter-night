"""GenRank.com API에서 증상별 AI 답을 받아 site/answers.js를 만든다.

    python3 tools/fetch_genrank.py

키는 환경 변수나 .env의 GENRANK_API_KEY에서 읽는다. 질문 3개라 하루 한도에서 3건을 쓴다.
"""
import json
import os
import re
import sys
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
URL = "https://www.genrank.com/api/v2/questions/results?language=ko&slugs="
QUESTIONS = {
    "감기": "health-otc-best-cold-medicine-2",
    "두통": "health-otc-best-pain-relief",
    "체함": "health-otc-best-digestive",
}
MIN_ANSWERS = 4  # 이보다 적게 나온 이름은 진열하지 않는다


def read_key():
    key = os.environ.get("GENRANK_API_KEY", "")
    env = ROOT / ".env"
    if not key and env.exists():
        found = re.search(r"^GENRANK_API_KEY=(\S+)$", env.read_text(), re.M)
        key = found[1] if found else ""
    if not re.fullmatch(r"grk_\w+", key):
        sys.exit("GENRANK_API_KEY가 없거나 형식이 다릅니다.")
    return key


def fetch(key):
    request = urllib.request.Request(
        URL + ",".join(QUESTIONS.values()), headers={"Authorization": "Bearer " + key}
    )
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        sys.exit(f"GenRank API {error.code}: {error.read(300).decode(errors='replace')}")


def count(result):
    """질문 하나의 4주 셀을 모델 구분 없이 더해 이름별 답 수를 센다."""
    names = {e["id"]: e["name"] for e in result["entities"]}
    trials, mentions = {}, {}
    for cell in result["cells_4w"]["cells"]:
        model, entity = cell["model_id"], cell["entity_id"]
        trials[model] = max(trials.get(model, 0), cell["trials"])
        mentions[entity] = mentions.get(entity, 0) + cell["mentions"]
    items = [[names[e], n] for e, n in mentions.items() if n >= MIN_ANSWERS and e in names]
    if not items:
        raise ValueError("답 수가 비어 있습니다: " + result["question"]["slug"])
    return {
        "slug": result["question"]["slug"],
        "question": result["question"]["text"],
        "answers": sum(trials.values()),
        "items": sorted(items, key=lambda item: (-item[1], item[0])),
    }


def build(data):
    by_slug = {r["question"]["slug"]: r for r in data["results"]}
    missing = [s for s in QUESTIONS.values() if s not in by_slug]
    if missing:
        raise ValueError("결과가 없는 질문: " + ", ".join(missing))
    window = by_slug[QUESTIONS["감기"]]["cells_4w"]
    return {
        "from": window["from_week"],
        "to": window["to_week"],
        "fetched": data["meta"]["generated_at"],
        "min": MIN_ANSWERS,
        "symptoms": {k: count(by_slug[s]) for k, s in QUESTIONS.items()},
    }


if __name__ == "__main__":
    answers = build(fetch(read_key()))
    body = json.dumps(answers, ensure_ascii=False, indent=1).replace("<", "\\u003c")
    (ROOT / "site/answers.js").write_text(
        "// tools/fetch_genrank.py가 만든 파일. 손으로 고치지 않는다. Source: GenRank.com\n"
        f"const ANSWERS = {body};\n"
    )
    for name, s in answers["symptoms"].items():
        print(name, s["answers"], s["items"])
