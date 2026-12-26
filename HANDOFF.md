# HANDOFF — Cognizant-Open-Agentic-Web-2027

> [1월 이어서 개발 · Count Once](docs/JANUARY.md) · [실행 코드 브랜치](https://github.com/hibi89/Cognizant-Open-Agentic-Web-2027/tree/work/january) · 첫 과제 **C1**. 이 브랜치의 [web 실행 안내](web/README.md)를 함께 읽는다.

**2026-12-26 KST · work/january · [기존 실행본 반입](https://github.com/hibi89/Cognizant-Open-Agentic-Web-2027/commit/39dd7a8714555fb4686136e4fa5445e79985073f)**
별도 압축 해제본, Node 24.22.3. node verify-local.mjs · 원본 일치 100, 배정 이동 25, 다른 서명 25, 로컬 HTTP 경로 9개 통과. 실제 브라우저 조작과 배포는 별도. 다음 작업은 **C1 · web/proof.js의 035 사례를 브라우저에서 자동 검증**. 아래 과거 계획과 구분한다.

> 2026-12-26 · 자체 ML 분석 엔진과 IL LABS Quality Engine(QE)은 설계·구현·검수·발표 범위에서 제외한다. 일반 회귀 시험과 대회 필수 기술은 유지한다.

## 2026-12-25 · [확정 구성](README.md)

수량이 같아도 공급사 변경 탐지를 중심으로 독립 시연한다. 제품별 테스트에서 공급사 이동과 단일 서명 오류를 교차 시험한다. ORBIT은 출처별 조회 순서만 관찰한다.

배정 변경과 서명만 틀린 경우를 분리하고, 근거 수집부터 정정 요청서 작성까지 같은 입력의 기준 방식과 비교한다. 이번 갱신은 설계 문서에 한정한다. 실환경 검증과 제출 완료를 의미하지 않는다.

---

### 이전 기록

## 2026-12-24 · 출처 대조 과정 표시

[설계도 v0.2](docs/BLUEPRINT.md) · [출처 대조 과정 표시 · 검증 계획](REQUIREMENTS.md#orbit-scope)

기존 수량 대조 화면에서 출처와 판정이 바뀐 이유를 보여준다. ORBIT의 P03 개념만 참고하며 별도 대시보드는 만들지 않는다. 기존 기능을 대조한 뒤 WEB-OBS 순서로 구현·독립 시험한다. 외부 ORBIT 연결은 선택 사항이다.

## 초기 생성 기록

State: P0_BOOTSTRAPPED. Product code: NOT_STARTED. P2: NOT_RUN.
Request: ax-web-voice-hackathons-20261220. Central pinned policy SHA: bfaca790ff010255bb4feb9eb7aaa67e02788214.
Assigned SWUs/REQs: UNASSIGNED. Allowed paths: UNASSIGNED.
Next: import owner-approved final blueprint, allocate independent module scope, fix API contracts and actual acceptance tests. No product implementation was performed by this bootstrap.
