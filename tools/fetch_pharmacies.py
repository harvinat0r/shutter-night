"""국립중앙의료원 API에서 전국 약국의 위치와 요일별 운영시간을 받아 site/pharmacies/를 만든다.

    python3 tools/fetch_pharmacies.py

키는 환경 변수나 .env의 DATA_GO_KR_KEY에서 읽는다. 받은 쪽은 .cache/에 날짜별로 두고 다시 쓴다.
"""
import json
import math
import re
import sys
import time
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import date

from fetch_stores import ROOT, drop_far, read_key

OUT = ROOT / "site/pharmacies"
CACHE = ROOT / ".cache/pharmacies" / date.today().isoformat()
URL = "https://apis.data.go.kr/B552657/ErmctInsttInfoInqireService/getParmacyFullDown?"
ROWS = 1000


def fetch_page(key, page):
    saved = CACHE / f"{page}.xml"
    if not saved.exists():
        query = urllib.parse.urlencode({"serviceKey": key, "pageNo": page, "numOfRows": ROWS})
        for attempt in range(3):
            try:
                with urllib.request.urlopen(URL + query, timeout=40) as response:
                    text = response.read().decode()
                if "<resultCode>00<" not in text:
                    raise ValueError
                break
            except (OSError, ValueError) as error:
                # 주소에 키가 들어 있으므로 오류의 종류만 알린다
                if attempt == 2:
                    raise RuntimeError(f"{page}쪽을 받지 못했습니다: {type(error).__name__}") from None
                time.sleep(1 + attempt)
        saved.parent.mkdir(parents=True, exist_ok=True)
        saved.write_text(text)
    body = ET.fromstring(saved.read_text()).find("body")
    return int(body.findtext("totalCount")), [{e.tag: e.text or "" for e in i} for i in body.iter("item")]


def fetch_all(key):
    total, rows = fetch_page(key, 1)
    with ThreadPoolExecutor(4) as pool:
        for _, more in pool.map(lambda p: fetch_page(key, p), range(2, math.ceil(total / ROWS) + 1)):
            rows += more
    rows = list({r["hpid"]: r for r in rows}.values())
    if len(rows) != total:
        sys.exit(f"{total}곳 중 {len(rows)}곳만 받았습니다.")
    return rows


def slot(start, close):
    """'0900', '2500'을 분으로 바꾼 [여는 때, 닫는 때]. 닫는 때는 자정을 넘으면 1440보다 크다."""
    if not (start and close):
        return 0
    s, c = (int(v[:2]) * 60 + int(v[2:]) for v in (start, close))
    # 다음 날 닫는 약국. 09:00~08:00처럼 잘못 적은 것으로 보이는 시간은 쓰지 않는다
    if c <= s:
        if c == s or not (c <= 360 or s >= 1080):
            return 0
        c += 1440
    return [s, c] if s < 1440 and c - s <= 1440 else 0


def phone(text):
    digits = re.sub(r"\D", "", text)
    # 휴대전화는 개인 번호일 수 있어 싣지 않는다
    return digits if re.fullmatch(r"0(2|[3-6]\d|70|50\d)\d{7,8}", digits) else ""


def pharmacy(row):
    """화면에 쓸 [이름, 주소, 위도, 경도, 전화, 월~일과 공휴일의 시간 8개]."""
    clean = lambda k: " ".join(row.get(k, "").split())
    lat, lng = float(row["wgs84Lat"]), float(row["wgs84Lon"])
    if not (33 < lat < 39 and 124 < lng < 132):
        lat = lng = None
    hours = [slot(row.get(f"dutyTime{d}s"), row.get(f"dutyTime{d}c")) for d in range(1, 9)]
    return [clean("dutyName"), clean("dutyAddr"), lat and round(lat, 5), lng and round(lng, 5), phone(row["dutyTel1"]), hours]


SHORT = {"서울": "서울특별시", "부산": "부산광역시", "대구": "대구광역시", "인천": "인천광역시", "경기": "경기도",
         "충북": "충청북도", "충남": "충청남도", "전북": "전북특별자치도", "경북": "경상북도", "경남": "경상남도",
         "광주": "전남광주통합특별시", "전남": "전남광주통합특별시",
         "광주광역시": "전남광주통합특별시", "전라남도": "전남광주통합특별시"}


def split_address(address):
    """주소를 (지금의 시도 이름, 시군구, 시도를 뺀 주소)로 나눈다."""
    sido, _, rest = address.partition(" ")
    sido = SHORT.get(sido, sido)
    return sido, "" if sido.startswith("세종") else rest.split(" ")[0], rest


def main():
    rows = [pharmacy(r) for r in fetch_all(read_key())]
    rows = [r for r in rows if any(r[5])]
    # 시군구는 편의점 자료와 같은 코드를 쓴다. 바뀌기 전 이름으로 적힌 곳은 가장 가까운 편의점의 시군구로 넣는다
    stores = json.loads((ROOT / "site/stores/index.json").read_text())["regions"]
    names = {(sido, sigungu): code for code, sido, sigungu, *_ in stores}
    spots = defaultdict(list)
    for code, sido, *_ in stores:
        spots[sido] += [(s[2], s[3], code) for s in json.loads((ROOT / f"site/stores/{code}.json").read_text()) if s[2]]
    groups, moved, lost = defaultdict(list), 0, []
    for r in rows:
        sido, sigungu, rest = split_address(r[1])
        code = names.get((sido, sigungu))
        if code is None and r[2] and spots.get(sido):
            code = min(spots[sido], key=lambda s: math.hypot((s[0] - r[2]) * 111, (s[1] - r[3]) * 88))[2]
            moved += 1
        if code is None:
            lost.append(r[1])
            continue
        r[1] = rest
        groups[code].append(r)
    if len(lost) > 20:
        sys.exit(f"시군구를 모르는 약국이 {len(lost)}곳입니다: {lost[:5]}")

    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("*.json"):
        old.unlink()
    regions = []
    for code, sido, sigungu, *_ in stores:
        here = sorted(groups.get(code, []), key=lambda r: r[1])
        drop_far(here)
        known = [r for r in here if r[2]]
        box = [f(r[i] for r in known) for f, i in ((min, 2), (min, 3), (max, 2), (max, 3))] if known else None
        regions.append([code, sido, sigungu, len(here), box])
        (OUT / f"{code}.json").write_text(json.dumps(here, ensure_ascii=False, separators=(",", ":")))
    total = sum(r[3] for r in regions)
    (OUT / "index.json").write_text(json.dumps(
        {"date": date.today().isoformat(), "total": total, "regions": regions}, ensure_ascii=False, separators=(",", ":")))
    print(f"시군구 {len(regions)}곳, 약국 {total}곳, 옮긴 곳 {moved}, 뺀 곳 {len(lost)} {lost[:5]}")


if __name__ == "__main__":
    main()
