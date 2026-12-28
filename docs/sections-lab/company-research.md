# 거인소프트 메인 콘텐츠 조사

2026-12-25 Chrome에서 [거인소프트 포트폴리오](https://giantsoft.co.kr/portfolio/homepage/index.php)의 상세 페이지와 각 회사의 공개 홈페이지를 확인했다. 요청에 따라 발견 경로를 한 곳으로 한정했다. 일본 사례를 제외하고 국내 기업 10곳의 메인 본문에서 한 구간씩 선정했다. 현재 운영 화면은 제작 당시와 다를 수 있다.

PC 1440×900, 태블릿 768×1024, 모바일 390×844에서 본문으로 이동해 촬영했다. reference 폴더의 gs 번호는 포트폴리오 번호이며 t는 태블릿, m은 모바일이다. 원본에는 인접한 섹션과 고정 메뉴가 일부 보인다. 구현본은 선택한 영역만 표시한다. 원본 확인은 스크롤과 표시 상태 위주로 진행했다. 아래 조작 방식에는 새로 설계한 동작이 포함된다. 실측은 PC 화면의 대표 제목 한 개를 기준으로 했다.

| ID | 회사와 업종 | PC 서체 / 크기 / 굵기 | 채택한 구성 | 구현한 동작과 변경 |
|---|---|---|---|---|
| SECTION011 | [비욘드아이](https://www.beyondi.co.kr/kr/index.php) · 디스플레이 · [제작 사례](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=549) | Pretendard / 63px / 800 | 왼쪽의 제품 설명과 우측 대형 사진을 함께 전환한다. | 스크롤에 묶인 장면 전환을 이전·다음 버튼으로 바꿔 다른 섹션과 조립할 수 있다. |
| SECTION012 | [나래나노텍](https://naraenano.co.kr/kr/) · 정밀장비 · [제작 사례](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=544) | GmarketSans / 45px / 600 | 왼쪽에 짧은 표제와 요약 표, 오른쪽에 소개 문구와 가로 사진을 배치한다. | 모바일에서도 사진과 주요 수치를 유지한다. |
| SECTION013 | [시온무역](https://www.siontrading.co.kr/kr/index.php) · 무역 · [제작 사례](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=536) | Pretendard / 52px / 700 | 사진과 짧은 설명이 있는 3열 카드에 포인터를 올리면 강조색이 채워진다. | 좁은 화면에서는 화살표로 한 장씩 탐색한다. |
| SECTION014 | [세은테크](https://www.set21.kr/kr/index.php) · 주차 관제 · [제작 사례](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=533) | Orbitron / 52px / 700 | 어두운 배경에 문의 문구와 높이가 다른 반투명 바로가기 두 개를 배치한다. | 배경을 CSS 곡선으로 구성하고 키보드 포커스에도 카드를 강조한다. |
| SECTION015 | [더스탠다드](https://www.thestandard.co.kr/kr/) · 의료기기 · [제작 사례](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=524) | Poppins / 75px / 600 | 좌측 분류와 날짜, 제목, 오른쪽 썸네일을 결합한 뉴스 목록이다. | 항목의 분류명에서 필터를 만들고 모바일은 상단으로 옮긴다. |
| SECTION016 | [유진에스엠알시 오토모티브테크노(주)](https://www.ysat.kr/kr/index.php) · 자동차 부품 · [제작 사례](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=514) | GMarketSans / 52px / 700 | 제품을 선택하면 해당 열이 넓어지면서 설명이 나타난다. | 좁은 화면에서는 세로로 접고 펼친다. |
| SECTION017 | [덴티움](https://dentium.com/en/index.php) · 치과 의료 · [제작 사례](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=504) | 제목 실측 미확인 | 전체 배경 위에 반투명 소식 카드와 사진을 한 쌍씩 얹는다. | 두 장씩 순환하고 좁은 화면에서는 세로로 배치한다. |
| SECTION018 | [바이오닉스](https://eng.bionicsro.co.kr/) · 바이오 · [제작 사례](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=501) | Montserrat / 67px / 800 | 소개 문구 옆에 원형 이미지 여섯 개를 두 줄로 배열한다. | 선택한 사진에 색을 입히고 왼쪽 안내를 갱신한다. |
| SECTION019 | [프리뉴](https://www.preneu.com/kr/index.php) · 무인항공 · [제작 사례](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=502) | "Noto Sans KR" / 75px / 900 | 한 장의 대형 사진 위에 네 개의 사업 분야를 배치한다. | 포인터와 터치로 분야를 선택하면 배경과 설명이 함께 바뀐다. |
| SECTION020 | [쎄믹스](https://www.semics.com/kr/index.php) · 반도체 · [제작 사례](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=453) | Poppins / 75px / 700 | 기업 사진 위에서 큰 소개 문구와 오른쪽 지표 세 줄을 대비한다. | 숫자와 단위를 함께 편집하고 모바일에서는 아래로 쌓는다. |

## 제외한 후보 26곳

- [신한씨엠](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=444) · 인물 사진에 문구를 겹친 히어로가 첫 세 구간을 차지함
- [대동이엔지](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=448) · 첫 구간이 영상 중심이고 별도 본문 노출이 적음
- [토마토시스템](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=452) · 다단 사업 소개가 카드 섹션과 중복됨
- [뉴퐁](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=454) · 팝업으로 메인 영역이 가려짐
- [니어스랩](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=469) · 가로 지표보다 배경과 수치를 결합한 쎄믹스 사례를 선정함
- [포인트모바일](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=471) · 뉴스 카드가 덴티움과 중복됨
- [원익피엔이](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=472) · 상품 패널이 유진 사례와 겹침
- [에스피시스템스](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=473) · 주요 구간이 배경 영상 위의 문구 중심임
- [세경하이테크](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=474) · 회사 소개보다 사진과 정보 표가 함께 있는 나래나노텍을 채택함
- [스마트키퍼(컴엑스아이)](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=475) · 브랜드 진입 선택에 특화된 구성임
- [웰랑](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=476) · 첫 구간이 고정 제품 비주얼 중심임
- [엠디에스코리아](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=477) · 첫 구간에서 히어로 비중이 높음
- [위츠](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=479) · 첫 구간이 자동차 영상 중심임
- [한화로보틱스](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=503) · 제품 소개와 뉴스 모두 선정 사례와 중복됨
- [MBC(주)문화방송](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=506) · 행사 홍보 히어로 위주임
- [파블로항공](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=517) · 항공 영상 중심으로 독립된 본문 구간이 적음
- [이노그로우](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=518) · 스크롤 연동 비주얼의 비중이 높음
- [이큐셀](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=520) · 제품 비주얼과 공지 띠가 결합돼 분리하기 어려움
- [진인프라](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=521) · 메인 영상 위의 카피가 중심임
- [금양케미칼](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=522) · 지도 중심 구성은 별도 지리 데이터가 필요함
- [넥스트에어로스페이스](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=526) · 항공 영상 스크롤 위주임
- [원풍(주)](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=527) · 소식 섹션이 다른 뉴스 사례와 유사함
- [현대에이치티 - 포스트](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=530) · 단일 제품의 긴 스크롤 연출임
- [신진화스너공업](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=541) · 제품 이미지의 장면 전환이 중심임
- [(주)엘라이트](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=548) · 대형 조명 비주얼의 첫 화면 비중이 높음
- [알케미스트](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=555) · 실제 사이트 본문을 확인하지 못함
