"""Score GenRank contest ideas (D1-D4 only) with the same 60/40 split as score_genrank.py.

Usage: python3 tools/score_genrank_idea.py ROUND_DIR [--pass 80]
ROUND_DIR holds judge-<seat>.json (6) and ceo.json; formats are in
contest/genrank-2027/ideas/idea-mode.md.
"""

from __future__ import annotations

import argparse
from pathlib import Path

from score_genrank import CRITERIA, check_keys, check_number, load_json, r1

ITEMS = ("D1", "D2", "D3", "D4")


def score_round(track: dict, judges: list[dict], ceo: dict) -> list[dict]:
    items = [i for i in track["items"] if i["id"] in ITEMS]
    conds = [c for i in items for c in i["conditions"]]
    if sorted(j["seat"] for j in judges) != sorted(track["seats"]):
        raise SystemExit(f"심사위원 구성이 다름: {[j['seat'] for j in judges]}")
    names = sorted(ceo["ideas"])
    # Some judges also answer D5-D8; those are out of scope for ideas, so drop them.
    skip = {c["id"] for i in track["items"] if i["id"] not in ITEMS for c in i["conditions"]}
    judges = [{**j, "ideas": {n: {k: v for k, v in a.items() if k not in skip}
                              for n, a in j["ideas"].items()}} for j in judges]
    out = []
    for j in judges:
        check_keys(f"{j['seat']} ideas", j["ideas"], names)
    for name in names:
        for j in judges:
            check_keys(f"{j['seat']} {name}", j["ideas"][name], [c["id"] for c in conds])
            if not all(isinstance(v["met"], bool) for v in j["ideas"][name].values()):
                raise SystemExit(f"{j['seat']} {name}: met은 true/false만 가능")
        c_scores = ceo["ideas"][name]["scores"]
        check_keys(f"ceo {name}", c_scores, ITEMS)
        for k, v in c_scores.items():
            check_number(f"ceo {name} {k}", v, 4)
        votes = {c["id"]: sum(j["ideas"][name][c["id"]]["met"] for j in judges) for c in conds}
        n = len(judges)
        raw = sum(c["points"] * votes[c["id"]] / n for c in conds)
        ai, boss = raw / (10 * len(items)) * 60, sum(c_scores.values()) / (4 * len(items)) * 40
        out.append({
            "idea": name, "ai": r1(ai), "ceo": r1(boss), "total": r1(ai + boss),
            "items": {i["id"]: r1(sum(c["points"] * votes[c["id"]] / n for c in i["conditions"])) for i in items},
            "ceo_items": c_scores, "votes": votes,
            "losses": sorted(((r1(c["points"] * (n - votes[c["id"]]) / n), c["id"], c["text"])
                              for c in conds if votes[c["id"]] < n), reverse=True),
        })
    return sorted(out, key=lambda x: -x["total"])


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("round", type=Path)
    ap.add_argument("--pass", dest="cut", type=float, default=80)
    a = ap.parse_args()
    judges = [load_json(p) for p in sorted(a.round.glob("judge-*.json"))]
    ceo = load_json(a.round / "ceo.json")
    print("아이디어 단계 점수: D1~D4만 채점해 100점으로 환산. D5~D8은 미채점\n")
    print("| 아이디어 | 합계 | AI 60 | 대표 40 | D1 | D2 | D3 | D4 | 판정 |\n|---|---|---|---|---|---|---|---|---|")
    res = score_round(load_json(CRITERIA)["tracks"]["dev"], judges, ceo)
    for r in res:
        cells = " | ".join(f"{r['items'][i]} / {r['ceo_items'][i]}" for i in ITEMS)
        print(f"| {r['idea']} | **{r['total']}** | {r['ai']} | {r['ceo']} | {cells} | {'통과' if r['total'] >= a.cut else '미달'} |")
    for r in res:
        print(f"\n## {r['idea']} 놓친 조건\n")
        for p, cid, text in r["losses"]:
            why = [f"{j['seat']}: {j['ideas'][r['idea']][cid]['reason']}" for j in judges if not j["ideas"][r["idea"]][cid]["met"]]
            print(f"- -{p} `{cid}` {text}")
            for w in why:
                print(f"  - {w}")
        c = ceo["ideas"][r["idea"]]
        print(f"- 대표: {c.get('comment', '')}")
        for k in ITEMS:
            print(f"  - {k} {c['scores'][k]}: {c.get('reasons', {}).get(k, '')}")


if __name__ == "__main__":
    main()
