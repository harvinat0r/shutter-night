# 셔터 내린 밤

GenRank.com 공모전 2027 개발 트랙 작품. 마감 2027-01-11 23:59.

- 화면은 `site/`의 정적 파일이다. 빌드 과정이 없다. AI 답 수는 `tools/fetch_genrank.py`가 만드는 `site/answers.js`에, 매장은 `tools/fetch_stores.py`가 만드는 `site/stores/`에, 약국은 `tools/fetch_pharmacies.py`가 만드는 `site/pharmacies/`에, 나머지 자료는 `site/data.js`에 둔다.
- 누구에게 맡길지 정할 때는 `team` 스킬(`/team`)을 따른다. 이 레포 전용 맥락은 `.agents/team-context.md`에 둔다.
- **공개 레포다.** API 키와 개인 정보를 커밋하지 않는다. 아이디어 기록과 모의 심사 결과는 `contest/genrank-2027/`에 공개로 둔다.
- 약 이름, 답 수, 매장은 출처에서 확인한 값만 쓴다. 이름만으로 제품을 가릴 수 없으면 "모름"으로 둔다.
- 약을 권하거나 먹는 양을 말하지 않는다. AI 답 수를 품질이나 판매 순위처럼 쓰지 않는다.
- 화면을 고치면 폭 375와 1280에서 셔터 내리기, 크게 보기, 편의점과 문 연 약국의 지역 고르기와 내 위치 찾기를 확인한다.
- 모의 심사는 `/genrank-judge`로 한다. 결과에는 "실제 심사가 아닌 모의 점수"라고 적는다.
