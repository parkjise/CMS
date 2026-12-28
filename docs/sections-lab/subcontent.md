# 서브 콘텐츠 5종

[통합 비교실](../gnb-lab/index.html#subcontent) · [단독 비교실](index.html#subcontent) · [거인소프트 포트폴리오](https://giantsoft.co.kr/portfolio/homepage/index.php)

2026-12-25에 기존 거인소프트 메인 콘텐츠 30종의 출처와 일본 사례를 제외하고 서브페이지 15개를 비교했다. PC 1440×900, 태블릿 768×1024, 모바일 390×844 원본은 정지 화면이다. PC의 포인터 이동 전후에 차이가 없는 경우도 있다. 구현본은 테넌트의 서체를 사용한다. 사진과 데이터는 비교실 예시이며 운영 테넌트에 저장하지 않는다.

| 변형 | 서브페이지 | 원본 관찰 | 선택 이유와 변경점 |
|---|---|---|---|
| SUBCONTENT001 | [원풍(주) · 사업장 안내](https://wonpoong.co.kr/kr/company/presence.php?anchor=content) · [제작 사례](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=527) | Pretendard. 사업장별로 30px 아래에서 0.8초 동안 진입한다. | 사업장 사진 옆에서 주소와 연락처를 바로 찾을 수 있다. 0.8초 동안 행이 올라온다. 운영시간을 추가하고 사진 비율과 버튼 색을 바꿨다. |
| SUBCONTENT002 | [파블로항공 · 연도별 주요 연혁](https://www.pabloair.com/kr/company/history.php) · [제작 사례](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=517) | Outfit과 Wanted Sans. 연도와 월을 두 열로 분리하고 모바일에서 세로선을 왼쪽으로 옮긴다. | 왼쪽 연도와 오른쪽 월별 기록을 수직선으로 잇는다. 연도마다 사진 한 장을 넣고 마우스를 올리면 해당 연도와 점을 강조한다. |
| SUBCONTENT003 | [서울시립대 산학협력단 · 분류형 FAQ](https://early.uos.ac.kr/kr/communication/faq.php) · [제작 사례](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=528) | SUIT. 유형별 필터 아래 회색 질문 행이 있고 작은 화면에서 선택 목록을 사용한다. | 대상별 분류와 질문 목록을 한 화면에 둔다. 분류 버튼은 작은 화면에서도 보인다. 질문을 선택하면 답변이 0.35초 동안 펼쳐진다. |
| SUBCONTENT004 | [위츠 · 단계별 채용 절차](https://ewits.co.kr/kr/recruit/process.php?anchor=content) · [제작 사례](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=479) | Wanted Sans. 단계 영역이 30px 아래에서 0.8초 동안 올라온다. | 다섯 단계의 번호와 아이콘, 심사 내용을 한 줄에서 비교한다. 0.8초 진입에 단계별 시차를 두고 작은 화면은 세로 목록으로 바꿨다. |
| SUBCONTENT005 | [웰랑 · 연간 실적 그래프](https://wellang.com/kr/invest/financial_info.php) · [제작 사례](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=476) | Red Hat Display. 짙은 배경의 실적 패널이 0.8초 동안 30px 올라온다. | 어두운 배경 위 막대와 직접 표시한 숫자로 연간 실적을 비교한다. 막대가 순차적으로 자라며 최근 연도를 민트색으로 강조한다. 표로 전환해 정확한 값을 읽을 수 있다. |

## 테넌트 적용

Dyna, Luma, Oliva의 CONTENT_BLOCK에서 section_variant에 위 변형 ID를 설정한다. title, subtitle, kicker는 공통이다. items는 아래 필드를 가진 객체의 JSON 배열이다. CTA는 cta_label과 cta_page_key 또는 cta_href를 함께 사용한다.

| 변형 | 항목 구성 |
|---|---|
| SUBCONTENT001 | title 사업장명, kicker 영문명, description 주소, category 운영시간, value 전화번호, image_url 사진, CTA 방문 안내 |
| SUBCONTENT002 | title 연도, image_url 사진, description에 줄마다 `03월\|연구소 개소` 형식으로 기록. 월이 없는 문장도 허용 |
| SUBCONTENT003 | category 분류, title 질문, description 답변, CTA 관련 안내 |
| SUBCONTENT004 | kicker 단계 번호, title 단계명, value 요약, description 설명, 선택적으로 image_url 아이콘과 CTA |
| SUBCONTENT005 | title 기간, value 부호가 있는 숫자, subtitle 단위. 시간순으로 입력하면 마지막 막대를 강조 |

## 검토 후 제외한 페이지

- [신진화스너공업 · 생산공정](https://shinjinfasteners.co.kr/kr/management/process.php) — 공정 흐름 대신 범용 단계형 채용 절차를 선택했다.
- [(주)엘라이트 · 조직도](https://www.l-light.co.kr/kr/company/org.php) — 계층 구조는 별도 상하 관계 데이터가 필요하다.
- [넥스트에어로스페이스 · NV-025](https://nextaerospace.co.kr/kr/product/nv_025_view.php?anchor=content) — 기체의 전용 제품 사진 의존도가 높다.
- [원풍(주) · 비전](https://wonpoong.co.kr/kr/company/corporate_values.php?anchor=content) — 같은 기업의 사업장 안내를 선택했다.
- [이큐셀 · 복리후생](https://www.eqcell.co.kr/kr/recruit/welfare.php) — 복리후생보다 단계별 채용 안내를 우선했다.
- [진인프라 · 데이터센터](https://www.jininfra.com/kr/business/ai.html) — 사업 소개보다 서브페이지 전용 정보 탐색에 집중했다.
- [세경하이테크 · 회사개요](https://sghitech.co.kr/kr/company/summary.php) — 대표자 소개가 기존 인사말과 겹친다.
- [엠디에스코리아 · 자주하는 질문](https://www.mdskorea.co.kr/kr/customer/faq.php) — FAQ는 이용자 유형별 분류가 있는 교육 사례를 선택했다.
- [한화로보틱스 · Introduction](https://hanwharobotics.com/en/company/intro?menuSeq=19) — 배경 위 대형 문구보다 구조화된 정보를 우선했다.
- [신진화스너공업 · 인증현황](https://shinjinfasteners.co.kr/kr/management/certification.php) — 인증서 이미지 목록 대신 표로도 읽을 수 있는 실적 정보를 선택했다.
