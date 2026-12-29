"""행정안전부 API에서 영업 중인 안전상비의약품 판매업소를 받아 site/stores/를 만든다.

    python3 tools/fetch_stores.py

키는 환경 변수나 .env의 DATA_GO_KR_KEY에서 읽는다. API는 시군구 코드가 있어야 결과를 주므로
코드를 차례로 조회한다. 하루 한도가 1,000건이라 받은 쪽은 .cache/에 날짜별로 두고 다시 쓴다.
"""
import json
import math
import os
import re
import statistics
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "site/stores"
CACHE = ROOT / ".cache/stores" / date.today().isoformat()
URL = "https://apis.data.go.kr/1741000/over_the_counter_medicine_stores_v2/info_v2?"
# 행정표준기관코드 앞자리. 기관이 새로 바뀐 곳은 코드가 달라서 자료가 나오는 코드를 직접 확인해 적었다.
CODES = [
    *range(3000000, 3490000, 10000),  # 서울, 부산, 대구
    3491000, 3501000, 3510500, *range(3520000, 3560000, 10000), 3561000, 3565000, 3570000, 3580000,  # 인천
    *range(3640000, 4180000, 10000),  # 대전, 울산, 경기
    *range(4181000, 4360000, 10000),  # 강원
    *range(4390000, 4640000, 10000),  # 충북, 충남
    *range(4641000, 4800000, 10000),  # 전북
    *range(5020000, 5140000, 10000), 5141000, *range(5150000, 5730000, 10000),  # 경북, 군위, 경남, 나중에 바뀐 시
    *range(5780000, 5920000, 5000),  # 전남광주통합특별시
    6510000, 6520000,  # 제주
]
ROWS = 100


def read_key():
    key = os.environ.get("DATA_GO_KR_KEY", "")
    env = ROOT / ".env"
    if not key and env.exists():
        found = re.search(r"^DATA_GO_KR_KEY=(\S+)$", env.read_text(), re.M)
        key = found[1] if found else ""
    if not key:
        sys.exit("DATA_GO_KR_KEY가 없습니다.")
    return urllib.parse.unquote(key)


def fetch_page(key, code, page):
    saved = CACHE / f"{code}-{page}.json"
    if saved.exists():
        return json.loads(saved.read_text())
    query = urllib.parse.urlencode({
        "serviceKey": key, "pageNo": page, "numOfRows": ROWS, "returnType": "json",
        "cond[OPN_ATMY_GRP_CD::EQ]": code, "cond[SALS_STTS_CD::EQ]": "01",
    })
    for attempt in range(3):
        try:
            with urllib.request.urlopen(URL + query, timeout=20) as response:
                body = json.load(response)["response"]["body"]
            break
        except (OSError, ValueError, KeyError) as error:
            # 주소에 키가 들어 있으므로 오류의 종류만 알린다
            if attempt == 2:
                raise RuntimeError(f"{code} {page}쪽을 받지 못했습니다: {type(error).__name__}") from None
            time.sleep(1 + attempt)
    saved.parent.mkdir(parents=True, exist_ok=True)
    saved.write_text(json.dumps(body, ensure_ascii=False))
    return body


def to_wgs84(x, y):
    """중부원점 TM(EPSG:5174, 베셀 타원체)을 위도와 경도로 바꾼다."""
    a, f = 6377397.155, 1 / 299.1528128
    e2 = f * (2 - f)
    ep2 = e2 / (1 - e2)

    def arc(p):
        return a * ((1 - e2 / 4 - 3 * e2**2 / 64 - 5 * e2**3 / 256) * p
                    - (3 * e2 / 8 + 3 * e2**2 / 32 + 45 * e2**3 / 1024) * math.sin(2 * p)
                    + (15 * e2**2 / 256 + 45 * e2**3 / 1024) * math.sin(4 * p)
                    - 35 * e2**3 / 3072 * math.sin(6 * p))

    m = arc(math.radians(38)) + y - 500000
    p = m / a
    for _ in range(6):
        p += (m - arc(p)) / a
    s, c, t = math.sin(p), math.cos(p), math.tan(p) ** 2
    n = a / math.sqrt(1 - e2 * s * s)
    r = a * (1 - e2) / (1 - e2 * s * s) ** 1.5
    d, g = (x - 200000) / n, ep2 * c * c
    lat = p - n * math.tan(p) / r * (d**2 / 2 - (5 + 3 * t + 10 * g - 4 * g * g - 9 * ep2) * d**4 / 24)
    lng = math.radians(127.0028902777778) + (d - (1 + 2 * t + g) * d**3 / 6) / c
    # 베셀에서 WGS84로 옮긴다 (7개 매개변수)
    n = a / math.sqrt(1 - e2 * math.sin(lat) ** 2)
    v = (n * math.cos(lat) * math.cos(lng), n * math.cos(lat) * math.sin(lng), n * (1 - e2) * math.sin(lat))
    rx, ry, rz = (math.radians(w / 3600) for w in (1.16, -2.31, -1.63))
    k = 1 + 6.43e-6
    x2 = -115.80 + k * (v[0] - rz * v[1] + ry * v[2])
    y2 = 474.99 + k * (rz * v[0] + v[1] - rx * v[2])
    z2 = 674.11 + k * (-ry * v[0] + rx * v[1] + v[2])
    a, f = 6378137.0, 1 / 298.257223563
    e2, h = f * (2 - f), math.hypot(x2, y2)
    lat = math.atan2(z2, h * (1 - e2))
    for _ in range(5):
        n = a / math.sqrt(1 - e2 * math.sin(lat) ** 2)
        lat = math.atan2(z2 + e2 * n * math.sin(lat), h)
    return math.degrees(lat), math.degrees(math.atan2(y2, x2))


def store(item):
    """화면에 쓸 [이름, 주소, 위도, 경도, 전화]. 쓸 수 없는 좌표와 전화는 비운다."""
    text = lambda k: " ".join((item.get(k) or "").split())
    try:
        lat, lng = to_wgs84(float(text("CRD_INFO_X")), float(text("CRD_INFO_Y")))
        if not (33 < lat < 39 and 124 < lng < 132):
            lat = lng = None
    except ValueError:
        lat = lng = None
    tel = re.sub(r"\D", "", text("TELNO"))
    # 휴대전화는 개인 번호일 수 있어 싣지 않는다
    tel = tel if re.fullmatch(r"0(2|[3-6]\d|70)\d{7,8}", tel) else ""
    return [text("BPLC_NM"), text("ROAD_NM_ADDR") or text("LOTNO_ADDR"),
            lat and round(lat, 5), lng and round(lng, 5), tel]


def region_name(stores):
    """주소에서 가장 많이 나온 시도와 시군구. 세종은 시군구가 없다."""
    def head(address):
        words = address.split() + ["", ""]
        return words[0], words[1] if re.search("[시군구]$", words[1]) else ""
    return Counter(head(s[1]) for s in stores if s[1]).most_common(1)[0][0]


def drop_far(stores):
    """같은 시군구 한가운데에서 100km 넘게 떨어진 좌표는 잘못된 값으로 보고 지운다."""
    here = [s for s in stores if s[2]]
    if not here:
        return
    lat0, lng0 = (statistics.median(s[i] for s in here) for i in (2, 3))
    for s in here:
        if math.hypot((s[2] - lat0) * 111, (s[3] - lng0) * 88) > 100:
            s[2] = s[3] = None


def main():
    key = read_key()
    with ThreadPoolExecutor(6) as pool:
        first = dict(zip(CODES, pool.map(lambda c: fetch_page(key, c, 1), CODES)))
        rest = [(c, p) for c, b in first.items() for p in range(2, math.ceil(b["totalCount"] / ROWS) + 1)]
        more = list(pool.map(lambda cp: (cp[0], fetch_page(key, *cp)), rest))
    items = {c: list(b["items"]["item"]) for c, b in first.items() if b["totalCount"]}
    for code, body in more:
        items[code] += body["items"]["item"]
    for code, rows in items.items():
        if len(rows) != first[code]["totalCount"]:
            sys.exit(f"{code}: {first[code]['totalCount']}곳 중 {len(rows)}곳만 받았습니다.")

    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("*.json"):
        old.unlink()
    regions, latest = [], ""
    for code, rows in items.items():
        stores = [store(r) for r in {r["MNG_NO"]: r for r in rows}.values()]
        stores = [s for s in stores if s[0] and s[1]]
        latest = max([latest, *(r["DAT_UPDT_PNT"][:10] for r in rows)])
        drop_far(stores)
        sido, sigungu = region_name(stores)
        prefix = sido + " "
        for s in stores:
            s[1] = s[1].removeprefix(prefix)
        stores.sort(key=lambda s: s[1])
        spots = [s for s in stores if s[2]]
        box = [f(s[i] for s in spots) for f, i in ((min, 2), (min, 3), (max, 2), (max, 3))] if spots else None
        regions.append([code, sido, sigungu, len(stores), box])
        (OUT / f"{code}.json").write_text(json.dumps(stores, ensure_ascii=False, separators=(",", ":")))
    regions.sort(key=lambda r: (r[1], r[2]))
    total = sum(r[3] for r in regions)
    (OUT / "index.json").write_text(json.dumps(
        {"date": latest, "total": total, "regions": regions}, ensure_ascii=False, separators=(",", ":")))
    print(f"시군구 {len(regions)}곳, 매장 {total}곳, 최근 갱신 {latest}")


if __name__ == "__main__":
    main()
