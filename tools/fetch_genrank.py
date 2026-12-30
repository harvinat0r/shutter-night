"""GenRank.com API에서 증상별 AI 답을 받아 site/answers.js를 만든다.

새 주가 나오면 지금 값을 prev로 남겨 무엇이 달라졌는지 보여 준다. 달라진 값이 없으면 파일을 고치지 않는다.

    python3 tools/fetch_genrank.py

키는 환경 변수나 .env의 GENRANK_API_KEY에서 읽는다. 받은 뒤에는 node tools/build_pages.mjs로 화면을 다시 만든다.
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
    "근육통": "health-otc-best-pain-patch",
    "비염": "health-otc-best-allergy",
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


def store_mentions(result, week):
    """그 주의 답 가운데 본문에서 편의점을 말한 답을 센다. 링크 제목에만 나온 것은 뺀다.

    약국이라고 콕 집어 물은 질문은 편의점을 말하지 않는 게 당연하므로 세지 않는다.
    """
    if "약국" in result["question"]["text"]:
        return None
    texts = [r["response_text"] for r in result.get("responses", []) if r["week_start"] == week and r.get("response_text")]
    bare = [re.sub(r"\[[^\]]*\]\([^)]*\)|https?://\S+", "", t) for t in texts]
    return [len(bare), sum("편의점" in t for t in bare)] if bare else None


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
        "store": store_mentions(result, result["cells_4w"]["to_week"]),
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


def with_previous(new, old):
    """새 주면 옛 값을 prev로 옮기고, 같은 주면 이미 있던 prev를 이어받는다."""
    if not old:
        return new
    if old["to"] < new["to"]:
        prev = {"to": old["to"], "symptoms": {k: s["items"] for k, s in old["symptoms"].items()}}
    else:
        prev = old.get("prev")
    return {**new, "prev": prev} if prev else new


def saved():
    path = ROOT / "site/answers.js"
    return json.loads(path.read_text().split("const ANSWERS = ", 1)[1].rstrip().rstrip(";")) if path.exists() else None


if __name__ == "__main__":
    old = saved()
    answers = with_previous(build(fetch(read_key())), old)
    if old and {**old, "fetched": ""} == {**answers, "fetched": ""}:
        sys.exit(print("달라진 값이 없습니다:", answers["to"]))
    body = json.dumps(answers, ensure_ascii=False, indent=1).replace("<", "\\u003c")
    (ROOT / "site/answers.js").write_text(
        "// tools/fetch_genrank.py가 만든 파일. 손으로 고치지 않는다. Source: GenRank.com\n"
        f"const ANSWERS = {body};\n"
    )
    for name, s in answers["symptoms"].items():
        print(name, s["answers"], s["items"])
