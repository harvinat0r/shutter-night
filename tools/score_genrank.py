"""Combine GenRank contest judge votes: AI panel 60 + CEO 40.

Judges only answer met / not met per condition (and the CEO judge 0-4 per item);
this script does all arithmetic, mirroring the published method:
condition score = points x (judges who said met / judges).

Run directory contents:
  judge-<seat>.json  {"seat": "Claude", "gates": {"GD1": true, ...},
                      "conditions": {"D1a": {"met": true, "reason": "..."}, ...},
                      "injection": false}
  ceo.json           {"scores": {"D1": 3.5, ...}, "reasons": {"D1": "..."}}   (optional)
  spread.json        {"D9": 0-10, "D10": 0-10}                               (optional)

Usage:
    python3 tools/score_genrank.py RUN_DIR --track dev|video [--prev PREV_RUN_DIR] [--json]
"""

from __future__ import annotations

import argparse
import json
import sys
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

CRITERIA = Path(__file__).resolve().parent.parent / "contest" / "genrank-2027" / "criteria.json"
AI_MAX, CEO_MAX, CEO_ITEM_MAX = 60, 40, 4


def r1(x: float) -> float:
    return float(Decimal(str(round(x, 9))).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))


def load_json(path: Path) -> dict:
    return json.loads(path.read_text(encoding="utf-8"))


def check_keys(label: str, got, want) -> None:
    missing, unknown = sorted(set(want) - set(got)), sorted(set(got) - set(want))
    if missing or unknown:
        raise SystemExit(f"{label}: 빠진 항목 {missing}, 기준에 없는 항목 {unknown}")


def check_number(label: str, value, top: float) -> None:
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not 0 <= value <= top:
        raise SystemExit(f"{label}: {value!r}는 0~{top} 숫자가 아님")


def score_panel(track: dict, judges: list[dict]) -> dict:
    """Prelim result and first-round score out of 80."""
    conds = [c for item in track["items"] for c in item["conditions"]]
    cond_ids, gate_ids = [c["id"] for c in conds], [g["id"] for g in track["gates"]]
    seats = [j.get("seat") for j in judges]
    if sorted(map(str, seats)) != sorted(track["seats"]):
        raise SystemExit(f"심사위원 구성이 다름: 필요 {track['seats']}, 받음 {seats}")
    for j in judges:
        check_keys(f"{j['seat']} conditions", j["conditions"], cond_ids)
        check_keys(f"{j['seat']} gates", j["gates"], gate_ids)
        votes = [v["met"] for v in j["conditions"].values()] + list(j["gates"].values())
        if not all(isinstance(v, bool) for v in votes):
            raise SystemExit(f"{j['seat']}: 충족 여부는 true/false만 가능")

    n = len(judges)
    votes = {c: sum(j["conditions"][c]["met"] for j in judges) for c in cond_ids}
    items = {
        item["id"]: r1(sum(c["points"] * votes[c["id"]] / n for c in item["conditions"]))
        for item in track["items"]
    }
    pass_votes = sum(all(j["gates"].values()) for j in judges)
    return {
        "votes": votes,
        "items": items,
        "first_round": r1(sum(items.values())),
        "per_judge": {
            j["seat"]: sum(c["points"] for c in conds if j["conditions"][c["id"]]["met"]) for j in judges
        },
        "pass_votes": pass_votes,
        "passed": pass_votes >= track["pass_votes"],
        "failed_gates": {g: n - sum(j["gates"][g] for j in judges) for g in gate_ids
                         if not all(j["gates"][g] for j in judges)},
        "injection": sum(bool(j.get("injection")) for j in judges) * 2 > n,
        "losses": sorted(
            ((c["points"] * (n - votes[c["id"]]) / n, c) for c in conds if votes[c["id"]] < n),
            key=lambda x: -x[0]),
    }


def final_score(track: dict, panel: dict, ceo: dict | None, spread: dict | None) -> dict:
    """AI 60 and CEO 40. Without spread, prorate the eight scored items and give the range."""
    base_max = 10 * len(track["items"])
    full_max = base_max + 10 * len(track["spread"])
    spread_ids = [s["id"] for s in track["spread"]]
    ai_base = sum(panel["per_judge"].values()) / len(panel["per_judge"])
    if spread is not None:
        check_keys("spread", spread, spread_ids)
        for k, v in spread.items():
            check_number(f"spread {k}", v, 10)
        s = sum(spread.values())
        ai = ai_low = ai_high = (ai_base + s) / full_max * AI_MAX
    else:
        s = None
        ai = ai_base / base_max * AI_MAX
        ai_low = ai_base / full_max * AI_MAX
        ai_high = (ai_base + full_max - base_max) / full_max * AI_MAX
    out = {"ai": r1(ai), "ai_range": [r1(ai_low), r1(ai_high)], "ceo": None, "total": None}

    if ceo is not None:
        check_keys("ceo", ceo["scores"], [i["id"] for i in track["items"]])
        for k, v in ceo["scores"].items():
            check_number(f"ceo {k}", v, CEO_ITEM_MAX)
        c = sum(ceo["scores"].values())
        gap = CEO_MAX - CEO_ITEM_MAX * len(track["items"])
        if s is not None:
            val = low = high = c + s / (full_max - base_max) * gap
        else:
            val, low, high = c / (CEO_MAX - gap) * CEO_MAX, c, c + gap
        out.update(ceo=r1(val), ceo_range=[r1(low), r1(high)], total=r1(ai + val),
                   total_range=[r1(ai_low + low), r1(ai_high + high)])
    if panel["injection"]:
        out.update(ai=0.0, ai_range=[0.0, 0.0], total=0.0, total_range=[0.0, 0.0])
        if ceo is not None:
            out.update(ceo=0.0, ceo_range=[0.0, 0.0])
    return out


def load_run(run: Path, track: dict) -> tuple[dict, dict, list[dict], dict | None]:
    judges = [load_json(p) for p in sorted(run.glob("judge-*.json"))]
    ceo = load_json(run / "ceo.json") if (run / "ceo.json").exists() else None
    spread = load_json(run / "spread.json") if (run / "spread.json").exists() else None
    panel = score_panel(track, judges)
    return panel, final_score(track, panel, ceo, spread), judges, ceo


def report(track: dict, panel: dict, final: dict, judges: list[dict], ceo: dict | None,
           has_spread: bool, prev: tuple[dict, dict] | None) -> str:
    n = len(judges)
    L = []
    rng = lambda key: "" if has_spread else f" (확산 0점~만점일 때 {final[key][0]}~{final[key][1]})"
    if panel["injection"]:
        L.append("**심사 AI를 겨냥한 숨은 지시문이 확인되어 최종 0점**\n")
    if final["total"] is not None:
        L.append(f"- 최종 예상: **{final['total']} / 100**{rng('total_range')}")
    L.append(f"- AI 심사위원: {final['ai']} / {AI_MAX}{rng('ai_range')}")
    if final["ceo"] is not None:
        L.append(f"- 대표: {final['ceo']} / {CEO_MAX}{rng('ceo_range')}")
    L.append(f"- 1차 점수: {panel['first_round']} / {10 * len(track['items'])}")
    L.append(f"- 예선: {'통과' if panel['passed'] else '탈락'} ({n}명 중 {panel['pass_votes']}명, {track['pass_votes']}명 이상 필요)")
    if prev:
        pp, pf = prev
        line = f"- 이전 대비: 1차 {panel['first_round'] - pp['first_round']:+.1f}"
        if final["total"] is not None and pf["total"] is not None:
            line += f", 최종 {final['total'] - pf['total']:+.1f}"
        L.append(line)
    if panel["failed_gates"]:
        text = {g["id"]: g["text"] for g in track["gates"]}
        L += ["", "## 예선에서 걸린 기준", ""]
        L += [f"- {text[g]}: {k}명이 미충족" for g, k in panel["failed_gates"].items()]
    L += ["", "## 점수를 가장 많이 놓친 조건", ""]
    L += [f"- +{r1(p)} `{c['id']}` {c['text']}" for p, c in panel["losses"][:5]] or ["- 없음"]
    L += ["", "## 심사위원별 점수 (80점 만점)", "", "| " + " | ".join(panel["per_judge"]) + " |",
          "|" + "---|" * n, "| " + " | ".join(str(v) for v in panel["per_judge"].values()) + " |"]
    L += ["", "## 항목별 점수", "", "| 항목 | AI (10점) | 대표 (4점) | 대표 심사평 |", "|---|---|---|---|"]
    for item in track["items"]:
        i = item["id"]
        cs = ceo["scores"][i] if ceo else "-"
        cr = str(ceo.get("reasons", {}).get(i, "")) if ceo else ""
        L.append(f"| {i} {item['name']} | {panel['items'][i]} | {cs} | {cr.replace('|', '/')} |")
    L += ["", "## 조건별 심사평"]
    for item in track["items"]:
        L += ["", f"### {item['id']} {item['name']} {panel['items'][item['id']]} / 10"]
        for c in item["conditions"]:
            v = panel["votes"][c["id"]]
            L += ["", f"**{c['text']}** {r1(c['points'] * v / n)} / {c['points']}점 ({n}명 중 {v}명)", ""]
            for j in judges:
                a = j["conditions"][c["id"]]
                L.append(f"- {j['seat']} {'충족' if a['met'] else '미충족'}: {a.get('reason', '')}")
    return "\n".join(L)


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    sys.stderr.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser()
    ap.add_argument("run", type=Path)
    ap.add_argument("--track", choices=["dev", "video"], required=True)
    ap.add_argument("--prev", type=Path)
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args()
    track = load_json(CRITERIA)["tracks"][args.track]
    panel, final, judges, ceo = load_run(args.run, track)
    if args.json:
        print(json.dumps({**{k: v for k, v in panel.items() if k != "losses"}, **final}, ensure_ascii=False))
        return
    prev = load_run(args.prev, track)[:2] if args.prev else None
    print(report(track, panel, final, judges, ceo, (args.run / "spread.json").exists(), prev))


if __name__ == "__main__":
    main()
