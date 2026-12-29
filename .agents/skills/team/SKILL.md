---
name: team
description: 요청을 받아 어떤 에이전트(직원)에게 맡길지 고르고, 혼자·병렬·토론 중 진행 방식을 정해 실행한 뒤 결과를 하나로 묶는 지휘 절차.
---

# 팀 지휘

`.claude/agents/`에는 직원(에이전트)이 100명 가까이 있다. 운영자가 이름을 다 알 필요는 없다. 운영자는 하고 싶은 일만 말하고, 이 스킬이 맞는 사람을 골라 일을 맡기고 결과를 정리해 올린다.

서브에이전트는 다른 에이전트를 부를 수 없다. 그래서 지휘는 에이전트가 아니라 메인 세션이 이 스킬로 한다.

## 언제 쓰나

- 운영자가 `/team <할 일>`로 부르거나, "누구한테 시키지?", "팀으로 해 줘", "전문가한테 맡겨 줘"라고 할 때
- 운영자가 에이전트 이름을 말하지 않았는데 일이 한 분야 전문 지식이나 여러 관점을 필요로 할 때

## 1단계: 일의 크기를 본다

| 경우 | 진행 방식 |
| --- | --- |
| 오타, 한 줄 수정, 사실 확인처럼 답이 하나인 일 | **아무도 부르지 않는다.** 메인 세션이 직접 한다. |
| 한 분야 일(예: 접근성 점검, 가격 정하기) | **한 명**에게 맡긴다. |
| 서로 독립인 여러 분야 일(예: 출시 전 접근성·보안·SEO 점검) | **2~4명 병렬**. 한 메시지에서 동시에 부른다. |
| 정답이 하나가 아닌 결정(방향, 범위, 디자인 시안 고르기) | **토론**: `panel` 스킬 절차(독립 의견 → 반박 → 정리)를 쓴다. |
| 여러 리뷰를 모아 "그래서 뭐부터?"를 정할 때 | 각자 돌린 뒤 `chief-of-staff`에게 정리를 맡긴다. |

5명 이상이 필요해 보이면 먼저 운영자에게 배정표를 보여주고 진행해도 되는지 묻는다. 토큰이 많이 든다.

## 2단계: 사람을 고른다

1. **팀 핵심부터.** 이 저장소의 `.agents/team-context.md`에 팀 구성(앱에 맞게 다듬은 에이전트)이 있으면 그 사람을 먼저 쓴다. 예: 기획은 `product-manager`, 마케팅은 `marketer`, 디자인 리뷰는 `jony-ive`.
2. **전문가가 필요하면 명부에서.** `ROSTER.md`(이 스킬 폴더)에서 분야별 목록과 "이럴 때 부른다"를 보고 고른다. 아래 상황별 조합을 먼저 본다.
3. **같은 역할이 여러 명 필요하면** 같은 에이전트를 관점만 바꿔 여러 번 부른다(예: `ui-designer`를 "모바일 우선", "첫 방문자 신뢰" 두 관점으로).
4. 고르기 애매하면 더 좁은 전문가보다 넓은 담당 한 명이 낫다.

## 상황별 조합

| 상황 | 부를 사람 |
| --- | --- |
| 새 기능 아이디어 "이거 만들까?" | `product-manager` (+ 근거가 필요하면 `ux-researcher`, `analytics-reporter`) |
| 새 앱·서비스 시작 | `product-manager`, `software-architect`, `rapid-prototyper` (+ 이름·포지셔닝은 `marketer`) |
| 화면 시안 리뷰 | `jony-ive` 한 명. 큰 결정이면 패널: `jony-ive`, `ui-designer`, `ux-researcher`, `brand-guardian` |
| 화면 만들기 | `ui-designer` 또는 `ux-architect`로 설계 → 구현은 메인 세션이나 `frontend-developer` |
| 출시 전 점검 | 병렬: `legal-compliance-checker`, `accessibility-auditor`, `evidence-collector`, `seo-specialist` (+ 결제·로그인이 바뀌었으면 `appsec-engineer`) |
| 큰 코드 변경 리뷰 | `code-reviewer` (+ 보안 영향이 있으면 `appsec-engineer`, AI가 쓴 코드가 많으면 `ai-generated-code-auditor`) |
| 버그를 작게 고치기 | `minimal-change-engineer` |
| 장애·사이트 다운 | `incident-response-commander` → 뒤에 `sre` |
| 느림 | `performance-benchmarker`, DB면 `database-optimizer` |
| 결제·구독 붙이기 | `payments-billing-engineer`, `pricing-analyst`, `legal-compliance-checker` |
| 로그인·회원 | `identity-access-engineer`, `privacy-engineer` |
| 검색 유입 | `seo-specialist` (+ AI 검색은 `ai-citation-strategist`, `aeo-foundations`) |
| 콘텐츠·SNS | `marketer` (+ 채널별 `instagram-curator`, `tiktok-strategist`, `video-optimization-specialist`) |
| 광고를 돌릴까 | `ppc-strategist` 또는 `paid-social-strategist`, 측정은 `tracking-specialist` |
| 지표·실험 판정 | `analytics-reporter`, `experiment-tracker` |
| 사용자 피드백 묶기 | `feedback-synthesizer`, `ux-researcher` |
| 여러 프로젝트 사이 시간 배분 | `studio-producer` |
| 주간 회의·"뭐부터 해?" | 관련 담당을 병렬로 돌린 뒤 `chief-of-staff` |
| 문서·README | `technical-writer` |
| 비용 줄이기 | `finops-engineer`, `finance-tracker` |

## 3단계: 맡기기 전에 배정표를 보여준다

운영자에게 한두 줄로 먼저 알린다.

```
배정: seo-specialist(검색 노출 점검), accessibility-auditor(접근성) — 병렬로 진행합니다.
```

그다음 부른다. 각 에이전트에게 주는 지시에는 다음을 넣는다.
- 한 문장 안건과 판단 재료(파일 경로, URL, 스크린샷)
- 이미 정한 것(다시 논의하지 않을 것)
- 원하는 결과 형식과 분량
- "작업 전에 `AGENTS.md`와 `.agents/team-context.md`를 읽어라"

## 4단계: 결과를 묶어 올린다

- 여러 명이면 겹치는 지적은 합치고, 서로 다른 의견은 합치지 않고 나란히 둔다.
- 형식: 한 줄 결론 → 할 일(우선순위, 담당) → 의견이 갈린 점 → 운영자가 정할 것.
- 에이전트 의견은 재료다. 최종 추천은 메인 세션이 근거와 함께 쓴다.
- 고칠 일이 나오면 운영자가 고른 뒤에 고친다. 지휘 단계에서 말없이 코드를 바꾸지 않는다.

## 하지 않는 것

- 답이 하나인 일에 에이전트 부르기
- 명부에 없는 이름 지어내기
- 운영자에게 알리지 않고 5명 이상 부르기
