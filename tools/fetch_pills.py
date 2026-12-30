"""식품의약품안전처 낱알식별 API에서 알약 사진을 받아 배경을 지우고 site/pills/에 저장한다.

    python3 tools/fetch_pills.py

키는 환경 변수나 .env의 DATA_GO_KR_KEY에서 읽는다. Pillow, numpy, scipy가 필요하다.
품목기준코드는 site/data.js의 LOOK에서 읽고, 앞면은 <코드>-f.webp, 뒷면은 <코드>-b.webp로 저장한다.
"""
import io
import json
import re
import sys
import urllib.parse
import urllib.request

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage
from scipy.spatial import ConvexHull

from fetch_stores import ROOT, read_key

OUT = ROOT / "site/pills"
CACHE = ROOT / ".cache/pills"
URL = "https://apis.data.go.kr/1471000/MdcinGrnIdntfcInfoService03/getMdcinGrnIdntfcInfoList03?"
WIDTH = 360  # 화면에서 가장 크게 쓰는 폭의 두 배쯤


def looks():
    """data.js에서 크기가 적힌 알약만 (코드, 모양, 긴 쪽, 짧은 쪽)으로 읽는다."""
    text = (ROOT / "site/data.js").read_text()
    row = r"kind: '(\w+)'.*?mm: \[([\d.]+), ([\d.]+)\].*?seq: (\d+)"
    return [(seq, kind, float(a), float(b)) for kind, a, b, seq in re.findall(row, text)]


def photo(key, seq):
    saved = CACHE / f"{seq}.jpg"
    if not saved.exists():
        query = urllib.parse.urlencode({"serviceKey": key, "type": "json", "item_seq": seq, "numOfRows": 1, "pageNo": 1})
        with urllib.request.urlopen(URL + query, timeout=20) as response:
            items = json.load(response)["body"].get("items") or []
        if not items or items[0]["ITEM_SEQ"] != seq:
            sys.exit(f"{seq}: 사진이 없습니다.")
        with urllib.request.urlopen(items[0]["ITEM_IMAGE"], timeout=20) as response:
            saved.parent.mkdir(parents=True, exist_ok=True)
            saved.write_bytes(response.read())
    return Image.open(io.BytesIO(saved.read_bytes())).convert("RGB")


def find_pills(image):
    """배경색과 다른 덩어리 가운데 가장 큰 둘. 왼쪽이 앞면이다."""
    pixels = np.asarray(image.filter(ImageFilter.GaussianBlur(1)), float)
    back = np.median(pixels[:: 7, ::7].reshape(-1, 3), axis=0)
    # 그림자는 배경과 색조가 같고 어둡기만 하므로 밝기를 맞춘 뒤의 색 차이도 함께 본다
    scale = pixels.sum(2, keepdims=True) / back.sum()
    hue = np.abs(pixels / np.maximum(scale, .05) - back).max(2)
    bright = (pixels - back).max(2)
    mask = (hue > 22) | (bright > 26)
    mask = ndimage.binary_opening(mask, iterations=3)
    mask = ndimage.binary_fill_holes(ndimage.binary_closing(mask, iterations=4))
    label, n = ndimage.label(mask)
    sizes = ndimage.sum(mask, label, range(1, n + 1))
    best = sorted(np.argsort(sizes)[-2:] + 1, key=lambda i: ndimage.center_of_mass(label == i)[1])
    return [label == i for i in best]


def tidy(mask, kind):
    """그림자 때문에 파인 가장자리를 메운다. 알약은 모두 볼록하므로 볼록 껍질을 쓴다."""
    ys, xs = np.nonzero(mask)
    hull = ConvexHull(np.c_[xs, ys])
    canvas = Image.new("1", mask.shape[::-1])
    ImageDraw.Draw(canvas).polygon([tuple(map(int, hull.points[i])) for i in hull.vertices], fill=1)
    full = np.asarray(canvas)
    if kind != "round":
        return full
    # 원형은 위와 왼쪽 가장자리가 깨끗하므로 그쪽을 기준으로 원을 다시 그린다
    ys, xs = np.nonzero(full)
    size = min(np.ptp(xs), np.ptp(ys)) * .985
    y, x = np.indices(mask.shape)
    return (x - xs.min() - size / 2) ** 2 + (y - ys.min() - size / 2) ** 2 <= (size / 2) ** 2


def cut(image, mask):
    """가장자리를 고르게 다듬어 투명 배경으로 잘라 낸다."""
    soft = ndimage.gaussian_filter(mask.astype(float), 3) > .5
    soft = ndimage.binary_erosion(soft, iterations=2)
    alpha = np.clip(ndimage.gaussian_filter(soft.astype(float), 1) * 255, 0, 255).astype("uint8")
    out = image.convert("RGBA")
    out.putalpha(Image.fromarray(alpha))
    out = out.crop(Image.fromarray(alpha).point(lambda v: 255 * (v > 8)).getbbox())
    if out.height > out.width * 1.05:  # 세워 찍은 면은 눕혀서 다른 면과 방향을 맞춘다
        out = out.transpose(Image.Transpose.ROTATE_90)
    return out.resize((WIDTH, round(WIDTH * out.height / out.width)), Image.LANCZOS)


def main():
    key = read_key()
    OUT.mkdir(exist_ok=True)
    for seq, kind, long, short in looks():
        image = photo(key, seq)
        for side, mask in zip("fb", find_pills(image)):
            pill = cut(image, tidy(mask, kind))
            ratio, real = pill.width / pill.height, long / short
            note = "" if abs(ratio / real - 1) < .08 else "  <- 비율이 자료와 다름"
            print(seq, kind, side, pill.size, f"{ratio:.2f} / {real:.2f}{note}")
            pill.save(OUT / f"{seq}-{side}.webp", quality=84, method=6)


if __name__ == "__main__":
    main()
