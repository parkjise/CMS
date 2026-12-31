# 방문자 로그인 비교실

[로그인 5종 열기](index.html) 또는 [통합 비교실](../gnb-lab/index.html)에서 로그인 탭을 선택한다. 원본 아래 구현본을 누르면 직접 조작할 수 있다. PC 1440×900, 태블릿 768×1024, 모바일 390×844 기준으로 축소 표시한다. 상세 비교에서는 비밀번호 포커스도 비교할 수 있다. Esc로 닫는다.

입력 검증에는 가상 값만 사용한다. 비교실과 CMS 미리보기는 인증 요청을 보내지 않는다. 실제 가입·찾기 이동, 소셜 로그인, 계정 잠금은 운영 회원 폼에서 처리한다. 커스텀에서는 브랜드, 제목, 설명, 버튼, 강조색, 바탕색, 모서리 및 로고를 바꾼다. 002·003·005는 일러스트 교체도 가능하다. PNG, JPG, WebP 각각 512KB 이하. 설정과 삭제는 현재 브라우저의 localStorage에 디자인 ID별로 저장한다. 파일 주소마다 저장소가 다를 수 있다. 삭제 목록에서 복원할 수 있다.

## CMS 연결

- 코드형 템플릿 매니페스트에 `login_variant: 'LOGIN003'`처럼 지정한다. 미지정이나 잘못된 ID는 기존 화면을 유지한다. 기존 템플릿에는 지정하지 않았다.
- 실제 주소는 `/{tenant_slug}/member/login`이며 커스텀 도메인에서는 슬러그를 뺀다. 회원 기능이 활성화된 사이트에서만 사용한다. 관리자 로그인에는 영향이 없다.
- 미리보기 예시는 `/demo/preview?tpl=TPL_LUMA&login=LOGIN003`이다. demo를 실제 슬러그로 교체하고 테넌트 콘텐츠에는 `&content=mine`을 추가한다.
- [공용 렌더러](../../apps/client/templates/shared/login/Login.tsx)와 기존 useLoginForm을 연결한다. 운영에서는 테넌트명과 사이트 로고를 사용한다. 비교실의 가상 브랜드와 문구는 운영에 반영하지 않는다.
- 루트에서 `node docs/login-lab/build.cjs`와 `node docs/gnb-lab/build.cjs`를 순서대로 실행한다.

## 선정 기록

2026-12-24 로컬 Chrome에서 확인했다. 일본 사이트는 제외했다. 국내는 서비스 로그인 주소로 직접 접근했고 해외 사례는 로그인 예제 검색 후 각 공식 UI 라이브러리의 공개 예제를 조사했다. 해외 3개는 운영 인증 서비스가 아닌 디자인 예제다. 해외 팀의 소재 국가와 개별 제작사 정보는 미확인이다. 원본 이미지는 비교실에서만 사용한다. 링크와 캡처는 sources.json과 reference에 있다. 파일명 뒤 t는 태블릿, m은 모바일, f는 비밀번호 포커스다.

| ID | 출처 | PC 비밀번호 입력 요소 실측 | 선정 이유와 변경점 |
|---|---|---|---|
| LOGIN001 | [무신사](https://www.musinsa.com/auth/login) · 한국 패션 | 539×34, 14px, 반경 4px, 테두리 0.2초 | 가운데 흰색 열과 가입 강조를 채택했다. 원본의 좁은 화면 잘림을 보완하고 소셜 버튼은 CMS 설정에 맡겼다. |
| LOGIN002 | [Mantine](https://ui.mantine.dev/component/authentication-image/) · UI 예제 | 387×40, 16px | 왼쪽 450px 폼과 대형 오른쪽 이미지를 채택했다. 건축 사진을 직접 그린 호수로 바꾸고 899px 이하에서 그림을 숨긴다. |
| LOGIN003 | [shadcn/ui](https://ui.shadcn.com/view/new-york-v4/login-04) · UI 예제 | 383×36, 14px, 반경 8px, 그림자 0.15초 | 중앙 분할 카드의 반쪽에 자체 도형을 배치했다. 768px까지 분할을 유지하고 760px 이하에서 단일 열로 바꾼다. |
| LOGIN004 | [MUI](https://mui.com/material-ui/getting-started/templates/sign-in-side/) · UI 예제 | 내부 358×20, 14px | 왼쪽 소개와 독립 카드를 채택했다. 기능 나열 대신 짧은 브랜드 문구를 넣고 어두운 배경을 적용했다. 899px 이하에서는 소개가 위로 이동한다. |
| LOGIN005 | [예스24](https://www.yes24.com/Templates/FTLogin.aspx) · 한국 서점 | 내부 330×28, 16px | 회원 폼과 프로모션을 나란히 두었다. 배너는 자체 도서 그림으로 교체하고 좁은 화면에서는 숨긴다. 비회원 주문 탭은 CMS 회원 기능 범위에서 제외했다. |

실측은 입력 요소 기준이며 외곽 컨테이너 크기와 다를 수 있다. 원본에서는 포커스와 화면 폭 변경만 확인했고 실제 계정 입력이나 인증을 수행하지 않았다. 비밀번호 표시, 검증, 로딩, 오류, 계정 찾기는 프로젝트 회원 규격으로 구현했다.

## 그 외 후보

| 후보 | 제외 사유 |
|---|---|
| [shadcn 01](https://ui.shadcn.com/view/new-york-v4/login-01) | 단일 중앙 카드가 001과 유사함 |
| [shadcn 02](https://ui.shadcn.com/view/new-york-v4/login-02) | 전면 분할이 002와 유사함 |
| [shadcn 03](https://ui.shadcn.com/view/new-york-v4/login-03) | 소셜 로그인 우선 구조가 테넌트별 설정에 의존함 |
| [shadcn 05](https://ui.shadcn.com/view/new-york-v4/login-05) | 계정 진입 순서가 기존 폼과 다름 |
| [Bootstrap](https://getbootstrap.com/docs/5.3/examples/sign-in/) | 중앙 정렬이 001과 중복됨 |
| [Flowbite](https://flowbite.com/application-ui/demo/authentication/sign-in/) | 일러스트 분할이 002와 중복됨 |
| [Preline](https://preline.co/blocks/authentication/forms/) | 예제 모음 페이지로 단일 폼 비교가 어려움 |
| [알라딘](https://www.aladin.co.kr/login/wlogin.aspx) | 도서 배너와 폼 조합이 005와 유사함 |
| [교보문고](https://mmbr.kyobobook.co.kr/login) | 모바일 캡처에서 접근 차단 |
| [컬리](https://www.kurly.com/member/login) | 접속 시 프로모션 화면이 표시됨 |
| [29CM](https://www.29cm.co.kr/login) | 로그인 화면 대신 사이트 탐색 화면이 표시됨 |

추가로 KRDS는 DNS 오류, 원티드·오늘의집·인프런은 접근 제한으로 조사하지 못했다.
