---
name: panel
description: 여러 에이전트가 같은 안건을 따로 보고, 서로 반박한 뒤, 진행자가 하나의 결정으로 묶는 토론 절차.
---

# 패널 토론

한 에이전트의 의견은 그 에이전트의 관점에 치우친다. 디자인·기획·마케팅·코드처럼 정답이 하나가 아닌 안건은 관점이 다른 에이전트 3~5명에게 따로 묻고, 한 번 서로의 의견을 반박하게 한 뒤, 진행자(이 세션)가 결정으로 정리한다.

에이전트 목록과 한 줄 역할은 `.agents/skills/team/ROSTER.md`에 있다. 주간 회의처럼 팀 전체 의견을 모을 때는 `chief-of-staff`가 진행자 정리를 맡을 수 있다.

## 언제 쓰나

- 운영자가 "패널", "토론", "여러 명이 봐줘", "디자이너 2~3명" 등으로 요청할 때
- 출시 전 화면 점검, 기능 범위 결정, 마케팅 방향, 구조 변경처럼 되돌리기 비싼 결정
- 쓰지 않는 때: 오타 수정, 한 줄 버그, 사실 확인처럼 답이 하나인 일. 그런 일에 패널을 돌리면 토큰만 쓴다.

## 기본 패널

안건에 맞는 패널을 고르고, 필요하면 한두 명을 바꾼다. 인원은 3~5명으로 둔다.

| 패널 | 구성 | 쓰는 때 |
|---|---|---|
| 디자인 | `jony-ive`(비판적 리뷰), `ui-designer`(시각·컴포넌트), `ux-researcher`(사용자 과업), `brand-guardian`(브랜드 일관성) | 화면 시안, 리디자인 방향 |
| 화면 출시 게이트 | `ui-finish-gate-reviewer`, `accessibility-auditor`, `evidence-collector`, `reality-checker` | 배포 직전 화면 점검 |
| 사용자 시점 | `persona-walkthrough`(페르소나별로 2~3번 따로 부른다), `behavioral-nudge-engine`, `ux-architect` | 전환·이탈, 첫 방문 경험 |
| 기획 | `product-manager`, `ux-researcher`, `analytics-reporter`, `sprint-prioritizer`, `business-strategist` | 다음에 무엇을 만들지, 범위 자르기 |
| 성장·마케팅 | `growth-hacker`, `seo-specialist`, `marketer`, `ai-citation-strategist`, `social-media-strategist` | 유입, 블로그·SNS 방향 |
| 코드 리뷰 | `code-reviewer`, `appsec-engineer`, `minimal-change-engineer`, `software-architect` | 큰 PR, 위험한 변경 |
| 구조·운영 | `software-architect`, `backend-architect`, `sre`, `database-optimizer`, `finops-engineer` | 서버·DB 구조, 비용 |
| 수익화 | `pricing-analyst`, `business-strategist`, `payments-billing-engineer`, `legal-compliance-checker` | 유료 기능, 가격 |

같은 역할을 여러 명 두고 싶으면(예: 디자이너 3명) 같은 에이전트를 여러 번 부르되, 각각 다른 관점을 지시한다. 예: `ui-designer`를 "모바일 우선", "정보 밀도 우선", "첫 방문자 신뢰 우선" 세 관점으로 따로 부른다. 같은 지시로 여러 번 부르면 비슷한 답만 나온다.

## 절차

1. **안건 정리** — 결정해야 할 질문을 한 문장으로 쓴다. 판단 재료(파일 경로, 스크린샷, URL, 제약, 이미 내린 결정)를 모은다. 이미 확정된 결정(예: 메모리·문서에 기록된 디자인 결정)은 "다시 논의하지 않음"으로 적어 함께 넘긴다.
2. **1라운드: 독립 의견** — 패널 전원을 한 메시지에서 동시에 부른다(Agent 도구 병렬 호출). 서로의 의견은 보여주지 않는다. 각자에게 같은 안건과 재료를 주고 아래 형식으로 답하게 한다.
   - 결론 한 줄(찬성/반대/조건부)
   - 근거 3개 이내(원칙·데이터·화면 근거)
   - 제안 1~3개(구체 수치·문구)
   - 가장 자신 없는 부분
3. **2라운드: 반박** — 의견이 갈린 지점만 골라, 반대 의견을 낸 에이전트에게 상대 의견 요약을 보여주고 "동의하는 점, 반박, 수정한 입장"을 짧게 받는다. 모두 같은 의견이면 2라운드는 건너뛴다. 라운드는 2번까지만 한다.
4. **정리** — 진행자가 아래 형식으로 운영자에게 보고한다.

```
## 안건
## 합의된 점
## 갈린 점과 각 입장 (누가, 왜)
## 진행자 추천 — 무엇을, 왜, 버린 안은 왜
## 운영자가 정할 것 (있으면)
```

## 지킬 것

- 에이전트 의견은 재료일 뿐이다. 최종 판단과 근거는 진행자가 쓰고, 다수결로 정하지 않는다.
- 패널의 지적을 코드에 반영하는 것은 운영자가 고른 뒤에 한다. 패널 단계에서는 파일을 고치지 않는다.
- 에이전트가 화면을 보지 않고 추정한 지적은 추정이라고 표시한다.
- 패널에게 저장소의 `AGENTS.md`와 `.agents/team-context.md`를 먼저 읽으라고 같이 전한다.
