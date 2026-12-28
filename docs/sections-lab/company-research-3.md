# 거인소프트 3차 메인 콘텐츠 비교 기록

[통합 갤러리에서 10종 보기](../gnb-lab/index.html#company3) · [단독 비교실](index.html#company3)

2026-12-25 [거인소프트 포트폴리오](https://giantsoft.co.kr/portfolio/homepage/index.php)에서 앞선 두 차수의 20개 회사와 일본 사례를 제외하고 후보 32개를 검토했다. 실제 홈페이지에서 히어로 아래 콘텐츠를 확인하고, 정보 구성과 움직임이 다른 10개를 골랐다.

## 비교 방법

1440×900, 768×1024, 390×844 화면에서 촬영했다. 원본은 정지 화면이며 PC는 포인터 이동 후 별도 캡처도 제공한다. 자동 전환이나 촬영 시점 때문에 두 화면이 달라질 수 있다. 원본의 동작은 실제 사이트 링크에서 확인할 수 있다. 아래 시간은 브라우저에서 확인한 애니메이션과 전환 기준이다. 서체는 일부 요소의 CSS 설정이며 구현본은 테넌트 서체를 사용한다.

| ID | 회사와 출처 | 선정 이유 | 원본 관찰 | 구현과 차이 |
|---|---|---|---|---|
| SECTION031 | [토마토시스템](https://tomatosystem.co.kr/kr/index.php) · [제작 사례](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=452) | 사진 위 두 열의 높이 차이로 숫자에 시선을 모은다. | Play. 두 열의 카드가 187px 지점에서 0px와 131px로 0.8초 동안 이동한다. | 카드가 0.8초 동안 떠오른다. 배경과 아이콘을 바꾸고 모서리에 곡선을 넣었다. |
| SECTION032 | [니어스랩](https://www.nearthlab.com/kr) · [제작 사례](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=469) | 긴 기술 설명과 번호가 붙은 짧은 목록을 나란히 둔다. | Montserrat. 설명이 37.5px 아래에서 0.9초 동안 올라오며 항목의 색 전환은 0.35초다. | 0.9초 진입 후 선택한 항목의 색이 0.35초에 바뀐다. 민트색 강조와 설명 전환을 추가했다. |
| SECTION033 | [포인트모바일](https://www.pointmobile.com/kr/index.php) · [제작 사례](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=471) | 가운데 제목과 큰 사진 세 장으로 보도 자료를 소개한다. | Outfit. 101% 아래에서 0.8초 동안 진입하며 지연은 0.1·0.3·0.5초다. 사진은 1.1배 확대된다. | 카드가 0.2초 간격으로 올라오고 사진은 0.4초 동안 확대된다. 청록 계열과 진행 막대 위치를 조정했다. |
| SECTION034 | [금양케미칼](https://www.kychem.co.kr/kr/index.php) · [제작 사례](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=522) | 왼쪽의 거점 표시와 오른쪽의 소개 문구를 연결한다. | Poppins. 점이 0.4초 뒤부터 0.6초 동안 커진다. 버튼은 50px 아래에서 0.8초 동안 올라온다. | 핀을 0.2초 간격으로 키운다. 실제 지도 대신 궤도 위 가상 거점을 선택하도록 구성했다. |
| SECTION035 | [켐트로닉스](https://chemtronics.co.kr/kr/index.php) · [제작 사례](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=110) | 큰 사업 사진 옆에 두 개의 메뉴와 가로 사진을 배치한다. | 가로 가림막이 0.2초 뒤 1.5초 동안 이동하고 문구가 아래에서 나타난다. | 1.5초 진입과 5초 사진 축소를 적용했다. 빨강을 짙은 청록으로 바꾸고 사업 전환 버튼을 넣었다. |
| SECTION036 | [현대에이치티](https://www.hyundaiht.co.kr/kr/) · [제작 사례](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=3) | 세로 사진 한 장과 가로 사진 두 장을 서로 다른 비율로 묶는다. | Poppins. 0.2초 뒤 가림막의 가로 배율이 1초 동안 0까지 줄어든다. | 색면이 1초 동안 옆으로 열린다. 주거 장면을 업무 공간으로 바꾸고 사진 사이에 얇은 여백을 뒀다. |
| SECTION037 | [네패스](https://www.nepes.co.kr/kr/) · [제작 사례](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=151) | 굵은 영문 제목과 다섯 개 사업 분야를 한 화면에 담는다. | S-CoreDream. 각 열이 30px 아래에서 1초 동안 올라온다. 호버 시 문구 이동 거리는 약 50px다. | 0.2초 간격으로 열이 나타나고 호버 시 문구가 30px 올라간다. 세로 강조선과 사진 비율을 바꿨다. |
| SECTION038 | [알피니언메디칼시스템](https://www.alpinion.com/en/main.do) · [제작 사례](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=197) | 기사 세 건과 행사 한 건을 배경색으로 분리한다. | Montserrat와 Noto Sans KR. 기사와 행사가 약 7대 3으로 분리된다. 포인터 이동 시 뚜렷한 변화는 확인되지 않았다. | 원본의 정적인 구도를 유지하고 기사 넘김과 사진 확대를 더했다. 행사 사진 모서리를 사선 처리했다. |
| SECTION039 | [이노룰스](https://inno-ax.com/kr/index.php) · [제작 사례](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=198) | 소개 문장 아래 업체명을 두 줄로 정렬한다. | Play. 원본 버튼은 0.3초 뒤 50px 아래에서 0.8초 동안 올라온다. | 0.3초 뒤에 제목이 올라온다. 로고 대신 가상 이름과 기호를 사용하고 배경에 원을 넣었다. |
| SECTION040 | [브라이토닉스이미징](https://www.brtnx.com/kr/index.php) · [제작 사례](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=232) | 같은 너비의 두 사진 아래 가치와 채용 정보를 구분한다. | Ubuntu. 두 열이 각각 위아래 30px에서 1초 동안 진입한다. 호버 시 0.3초 동안 사진이 확대된다. | 두 열이 반대 방향에서 진입하고 1.25초 뒤 색면이 아래로 열린다. 보라색과 밑줄 링크로 바꿨다. |

샘플 사진은 프로젝트에 포함된 Dyna와 Luma의 이미지를 썼다. 수치와 회사명, 파트너, 일정은 편집 예시다. 원본의 전체 페이지 스크롤 잠금은 적용하지 않았다. 섹션 진입 시 모션을 재생하며 슬라이드는 사용자가 넘긴다. 시스템에서 동작 줄이기를 선택하면 진입 효과와 숫자 애니메이션을 생략한다.

## 이번에 선택하지 않은 후보

- 본문이 비어 있거나 짧아 비교할 콘텐츠가 충분하지 않았던 후보 — [원익피엔이](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=472), [중앙미생물연구소](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=154), [에스아이에스오](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=150), [이롬글로벌](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=133), [롤링스톤(미코바이오메드)](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=136)
- 산업·제조 분야 사진과 사업 소개는 이번 차수의 031·035·037을 우선 선정했다. 같은 분야의 나머지 후보 — [한화로보틱스](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=503), [원풍(주)](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=527), [세경하이테크](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=474), [로보스타(LG계열사)](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=412), [장안하이텍](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=317), [(주)유니드](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=234), [이노테크](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=116), [가우리안](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=9)
- 기술·의료 분야에서는 선택형 목록과 소식·행사 조합을 우선 선정했다. 다음 차수에 검토할 후보 — [사이람](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=432), [셀바스헬스케어](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=381), [엔아이디에스](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=352), [쿠콘](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=278), [힘스인터내셔널](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=246), [신시웨이](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=253)
- 브랜드 및 생활 분야에서 이번에는 공간 사진 배너를 선택했다. 보류한 후보 — [온타이드(국동)](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=394), [예건](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=155), [파세코](https://giantsoft.co.kr/portfolio/homepage/view.php?idx=152)
