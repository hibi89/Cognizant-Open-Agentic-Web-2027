# Cognizant · 두 사이트가 약속한 100개는 정말 100개일까?

**Count Once** · Node 24 · Run `node verify-local.mjs`, then `node web/start.mjs`. Open **/proof.html** at the printed loopback origin. [English walkthrough](web/README.md). Synthetic local demo. No public deployment verified.

> [1월 이어서 개발 · Count Once](docs/JANUARY.md) · [실행 코드 브랜치](https://github.com/hibi89/Cognizant-Open-Agentic-Web-2027/tree/work/january) · 첫 과제 **C1**. 이 브랜치의 [web 실행 안내](web/README.md)를 함께 읽는다.

> 2026-12-26 · 자체 ML 분석 엔진과 IL LABS Quality Engine(QE)은 설계·구현·검수·발표 범위에서 제외한다. 일반 회귀 시험과 대회 필수 기술은 유지한다.

## 확정 구성 · 2026-12-25

60개와 40개에서 중복 24개를 찾는다. 고유 수량이 100개로 같아도 35번의 공급사 배정이 A에서 B로 바뀌면 두 출처를 추적한다.

**검증 설계** — 제품별 테스트에서 공급사 이동과 단일 서명 오류를 교차 시험한다. ORBIT은 출처별 조회 순서만 관찰한다.

**다음 검증** — 배정 변경과 서명만 틀린 경우를 분리하고, 근거 수집부터 정정 요청서 작성까지 같은 입력의 기준 방식과 비교한다.

[Design](docs/BLUEPRINT.md) · [Portfolio](https://github.com/hibi89/hackathon-command-center-2026/blob/main/projects/SOVIA.md) · [Engine scope](https://github.com/hibi89/IL-LABS-SOVIA/blob/main/docs/ENGINE-SCOPE.md)

Two websites promise 100 units. Their evidence only accounts for 76 distinct units.

**[현재 설계도 · Working design](docs/BLUEPRINT.md)** · [공통 시험 예제](docs/case-100.json)

2026-12-24 · [출처 대조 과정 표시 · 검증 계획](REQUIREMENTS.md#orbit-scope)

설계 단계. 첫 시연 후보와 전환 기준을 문서화했습니다. 구성은 확정했고 출품 전 검증은 남아 있습니다.

---

## 초기 비교 후보 · 견적 요청을 정리하는 웹 에이전트

[Cognizant Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/) · 개념 초안 · 구현 및 최종 검수 전

> “사무실 세 곳에 에어컨 청소 견적을 받고 싶어요. 한 곳은 주말만 가능해요.”

담당자가 여러 페이지에 같은 내용을 다시 쓰는 수고를 줄인다. 브라우저에서 에이전트가 지점별 조건을 비교하고, 비어 있는 항목만 질문해 검토 가능한 견적 요청서 한 장을 만든다.

## 제안 흐름

```mermaid
flowchart TD
    A["사용자 또는 다른 웹 에이전트"] --> B["공개 JSON에서 가능한 작업 확인"]
    B --> C["브라우저 런타임에서 요청 해석"]
    C --> D{"지점별 수량과 희망일이 있는가?"}
    D -->|누락| E["빠진 항목만 질문"]
    E --> C
    D -->|충족| F["서비스 조건과 대조해 초안 작성"]
    F --> G{"담당자 승인"}
    G -->|수정| C
    G -->|승인| H["모의 접수함에 한 번만 등록"]
```

## 첫 시연과 검토 질문

가상 지점 세 곳 중 주말 방문이 어려운 한 곳을 표시한다. 사용자가 그 지점의 희망일만 바꾸면 변경 전후를 나란히 보여준다.

- 외부 에이전트가 공개 명세를 읽고 사람과 같은 초안 작성 기능을 호출할 수 있을까?
- 승인 후 내용이 바뀌면 기존 승인을 무효화하고 중복 접수를 막을 수 있을까?

실제 발송과 결제는 시연 범위에서 제외한다. [대회 규정](https://cognizant-agenticweb.devpost.com/rules)

## SOVIA 연동 설계 · 2026-12-24

**Cognizant의 역할** — 두 웹사이트의 수량을 공통 식별자 단위로 대조한다. 독립 시연에서는 중복 24개의 출처를 펼쳐 보이고, 식별체계가 다르면 수량 확정을 보류한다.

**공통 기반**은 Cognizant의 출처 대조와 Arbitrum의 승인 버전 확인이다. Twilio는 현장 확인이 필요할 때만 연결한다. 전화 연결이 없어도 자료로 확인된 건은 진행하고, 확인이 필요한 건은 보류한다.

### 구매 100개로 보는 연결 순서

| 단계 | 프로젝트 | 판단과 다음 단계 |
|---|---|---|
| 1 | [Cognizant](https://github.com/hibi89/Cognizant-Open-Agentic-Web-2027) | A 60개와 B 40개에서 24개가 겹친다. 확인된 수량은 76개다. |
| 2 | [Twilio](https://github.com/hibi89/Twilio-Voice-AI-Hackathon-2027) | 담당자가 같은 상자라고 정정한다. 부족한 24개는 C에서 조달하는 안을 만든다. |
| 3 | [Nebius · RuleLens](https://github.com/hibi89/Nebius-AI-Builder-2027) | 새 공급처 C에 적용할 조항을 찾아 필요한 검토와 근거를 제시한다. |
| 4 | [Arbitrum](https://github.com/hibi89/Arbitrum-Robinhood-Buildathon-2027) | 총액은 100만 원이지만 A·B 각 60만·40만 원에서 A·B·C 각 60만·16만·24만 원으로 바뀐다. 이전 승인을 차단하고 다시 승인을 받는다. |
| 5 | [MACHINE AGE · SOVIA](https://github.com/hibi89/Machine-Age-2027) | 검토 과정을 조율하고 승인된 최신 계획만 한 번 처리한다. |

같은 주문 번호 아래 근거, 배분표, 규정 버전을 함께 추적한다. 승인 후 어느 하나라도 바뀌면 실행을 멈추고 다시 검토한다. [합성 구매 예제](https://github.com/hibi89/Cognizant-Open-Agentic-Web-2027/blob/main/docs/case-100.json)는 시연용이며 실제 지급은 없다.

각 출품작은 다른 네 서비스 없이 자체 예제로 시연한다. 공통 예제와 기존 설계, 대회 기간에 새로 개발한 기능은 별도로 기록한다. 이 연동 계획은 구현 및 통합 검증 전이다.
