# 셔터 내린 밤

약국이 닫힌 밤, AI가 추천한 약 가운데 **편의점에서 살 수 있는 것**을 셔터를 내려 확인하는 웹입니다.

- 써 보기: https://harvinat0r.github.io/shutter-night/
- 상태: 시안. GenRank.com 공모전 2027 개발 트랙 준비 중

## 써 보는 순서

1. 감기, 두통, 체함, 근육통, 비염 중 하나를 고릅니다. 증상마다 주소가 따로 있습니다(`/cold/`, `/headache/`, `/digestion/`, `/muscle-pain/`, `/rhinitis/`).
2. 2층 약국의 셔터를 끌어내립니다. 편의점에서 파는 약만 1층으로 떨어집니다. 비염약처럼 하나도 없으면 문 연 약국 찾기로 이어집니다.
3. 이번 주 AI 답 가운데 편의점을 말한 답이 몇 개인지 보고, 결과를 가족이나 친구에게 보냅니다. 답 본문에 ‘편의점’이 나온 답만 세고 링크 제목은 뺍니다. 비염은 ‘약국에서’라고 물은 질문이라 세지 않습니다.
4. 떨어진 약을 누르면 점원에게 보여 줄 이름이 크게 뜹니다.
5. 내 위치나 시군구로 약 판매를 등록한 편의점을 찾아 지도에서 엽니다.

## 자료

| 자료 | 쓴 곳 | 기준일 |
|---|---|---|
| [GenRank.com](https://www.genrank.com/ko-kr) API `/questions/results` | 진열한 약 이름과 AI 답 수 | 2026-12-27 주 |
| [보건복지부 안전상비의약품](https://www.mohw.go.kr/menu.es?mid=a10702040200) | 편의점에서 파는 13개 품목과 포장 | 2026-03-31 |
| [국립중앙의료원 전국 약국 정보 조회 서비스 API](https://www.data.go.kr/data/15000576/openapi.do) | 운영시간이 등록된 약국 25,337곳의 위치·전화·요일별 시간 | 2026-12-30 |
| [식품의약품안전처 의약품 낱알식별 정보 API](https://www.data.go.kr/data/15057639/openapi.do) | 알약 앞뒤 사진 19종(이용허락범위 제한 없음, 배경만 지움) | 2026-12-30 |
| [식품의약품안전처 의약품안전나라](https://nedrug.mfds.go.kr/searchDrug) | 약의 모양, 색, 크기, 성분 | 2026-12-29 |
| [행정안전부 안전상비의약품 판매업소 API](https://www.data.go.kr/data/15154791/openapi.do) | 전국 등록 매장 41,797곳 | 2026-12-28 |

AI 답 수는 품질이나 판매 순위가 아닙니다. 어떤 약을 먹을지는 알려 주지 않습니다.

## 아직 없는 것

- 병과 포의 사진. 식약처 낱알식별 자료에는 알약만 있습니다. 제약사 제품 사진은 허락 없이 쓰지 않고, `site/pill.js`가 실물의 색 배치를 따라 그립니다.
- 매장별 재고. 공공데이터에 없어서 매장에 물어보도록 안내합니다.
- 약국의 임시·격주 휴무. 등록된 요일별 운영시간만 비교하므로 전화 확인을 권합니다. 공휴일은 `site/hours.js`에 2027년 3월까지 적었습니다.

## 실행

```bash
python3 -m http.server 8792 --directory site
```

AI 답 수를 새로 받을 때는 `.env`에 `GENRANK_API_KEY`를 넣고 실행합니다. 결과는 `site/answers.js`에 저장되고, 키는 브라우저로 나가지 않습니다.

```bash
python3 tools/fetch_genrank.py
node tools/build_pages.mjs
```

새 주가 나오면 지난 집계를 `prev`로 남겨 달라진 약을 첫 화면에 보여 줍니다. `build_pages.mjs`는 `tools/page.html`에 약 이름과 결과를 채워 첫 화면과 증상별 화면, `sitemap.xml`을 만듭니다. `site/index.html`은 직접 고치지 않습니다.

`.github/workflows/refresh.yml`이 매일 새 결과를 확인해 바뀌었을 때만 다시 배포합니다. 저장소 비밀 값 `GENRANK_API_KEY`를 등록해야 움직입니다.

매장 목록은 `DATA_GO_KR_KEY`를 넣고 받습니다. API가 시군구 코드를 요구해서 230곳을 차례로 조회하고 시군구별 파일로 나눕니다. 좌표는 EPSG:5174에서 위도·경도로 바꾸고, 휴대전화 번호는 싣지 않습니다.

```bash
python3 tools/fetch_stores.py
```

`main`에 올리면 GitHub Actions가 `site/`를 GitHub Pages에 배포합니다.

## 만든 과정

`contest/genrank-2027/`에 아이디어 후보, 데이터 메모, 모의 심사 기록이 있습니다. 점수는 Claude 모델로 해 본 **모의 점수**이며 실제 공모전 심사 결과가 아닙니다. `/genrank-judge`와 `tools/score_genrank.py`로 다시 심사합니다.

```bash
python3 -m unittest discover tests
```

## 에이전트

`.claude/agents/`에는 작업을 돕는 Claude Code 에이전트 98개와 공모전용 3개가 있습니다. 대부분 [agency-agents](https://github.com/msitarzewski/agency-agents)(MIT)를 한국어로 옮긴 것이며, 라이선스는 `.claude/agents-LICENSE`에 있습니다.
