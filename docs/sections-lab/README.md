# 테넌트 메인 콘텐츠 40종 · 서브 콘텐츠 5종

[서브 콘텐츠 5종 비교](../gnb-lab/index.html#subcontent) · [서브페이지 출처와 설정 방법](subcontent.md)

[거인소프트 3차 10종 열기](../gnb-lab/index.html#company3) · [3차 측정 기록](company-research-3.md) · [거인소프트 2차 10종 열기](../gnb-lab/index.html#company2) · [2차 측정 기록](company-research-2.md) · [거인소프트 1차 10종 열기](../gnb-lab/index.html#company) · [전체 메인 섹션](index.html) · [선정 기록](company-research.md)

통합 비교실의 **메인 섹션 (40)** 탭에서 전체 섹션과 거인소프트 1차·2차·3차를 전환한다. 2차와 3차 상세 비교 및 전체 화면에서 **모션 다시 보기**를 누르면 진입 애니메이션을 재생한다. 로그인 5종은 [로그인 탭](../gnb-lab/index.html#login)에 있다. HTML을 브라우저에서 직접 열 수 있다.

- 원본 아래 구현본을 누르면 큰 화면에서 직접 조작할 수 있다. 상세 비교에서는 이전·다음과 Esc를 지원한다.
- 거인소프트 30종은 1440px, 768px, 390px로 비교한다. 기존 항목에 해당 너비의 원본이 없으면 누락을 표시한다.
- 커스텀에서 표제·제목·설명·색상과 항목별 문구, 버튼 및 사진을 바꾼다. 거인소프트 30종의 업로드는 JPG, PNG, WebP 각 512KB 이하다. 항목 수는 예시별로 고정했다. 저장 전 취소하거나 기본 예시로 초기화할 수 있다.
- 갤러리 설정과 삭제 목록은 브라우저 localStorage에만 남는다. HTML 파일별로 저장 공간이 다를 수 있다. 삭제한 항목에서 복원할 수 있다. 예시 링크는 클릭 안내만 표시한다.

## 테넌트 템플릿에서 사용

Dyna, Oliva, Luma의 기존 CONTENT_BLOCK에 유효한 `section_variant`를 지정하면 [TenantSection](../../apps/client/templates/shared/sections/TenantSection.tsx)이 렌더링된다. 미지정·알 수 없는 값은 기존 layout 처리를 따른다. 운영 사이트의 블록이나 관리자 설정 화면은 변경하지 않았다.

| 설정 키 | 값 |
|---|---|
| section_variant | SECTION001 ~ SECTION040 또는 SUBCONTENT001 ~ SUBCONTENT005 |
| kicker, title, subtitle | 짧은 표제, 제목, 보조 문구 |
| image_url | 대표 사진 또는 배경 |
| items | 아래 배열을 JSON 문자열로 저장 |

```json
[
  {"id":"power","title":"전력 제어","description":"제어 모듈을 설계합니다.","image_url":"/images/power.webp","cta_label":"사업 소개","cta_page_key":"about"},
  {"id":"sensor","title":"센서","description":"온도와 압력을 측정합니다.","image_url":"/images/sensor.webp"}
]
```

사이트에 있는 실제 이미지와 페이지 키를 사용한다. 미디어룸 분류는 category, 날짜 등 보조 문구는 kicker, 수치는 value에 넣는다. CTA는 cta_label과 cta_page_key 또는 cta_href가 함께 있어야 한다. 테넌트 페이지 키가 있으면 미리보기 주소와 커스텀 도메인을 반영한다. [갤러리 데이터](sites.json)의 sample: 값은 빌드 시 기존 dyna·luma 템플릿 사진으로 교체되며 운영 데이터에는 사용하지 않는다. art: 값은 비교실 전용 SVG로 치환한다. 2차 연혁은 항목별 title에 연대, description에 줄바꿈으로 구분한 이력을 넣는다. 수치 애니메이션은 value에 숫자와 단위를 넣어 사용한다.

### 3차 섹션 항목 구성

- SECTION031은 value에 지표를 넣는다. SECTION032는 항목별 kicker와 description을 선택 영역에 표시한다.
- SECTION033은 뉴스를 순환한다. SECTION034는 지리적 좌표가 없는 거점 선택기다. 짧은 지명과 설명을 사용한다.
- SECTION035는 첫 항목과 다섯 번째 이후 항목을 큰 사진으로 순환한다. 두 번째와 세 번째는 각각 링크 하나가 있는 메뉴 블록이며 네 번째는 가로 사진이다.
- SECTION036은 큰 사진 1장과 작은 사진 2장, SECTION037은 사업 5개를 권장한다. SECTION038은 항목이 둘 이상이면 마지막 항목을 행사로 고정한다.
- SECTION039는 파트너별 image_url이 없으면 도형과 이름을 조합한다. SECTION040은 가로 사진 2장을 권장한다.

저장소 루트에서 두 비교실을 함께 빌드한다.

```sh
node docs/sections-lab/build.cjs
node docs/gnb-lab/build.cjs
```
