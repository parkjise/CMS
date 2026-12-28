# 테넌트 공지사항 비교실 (리스트 · 뷰 · 쓰기 세트)

5종의 공지사항 디자인(`NOTICE001`~`NOTICE005`)마다 **리스트 화면**, **뷰(상세) 화면**, **쓰기 화면**을 하나의 세트로 제공합니다.

브라우저에서 [index.html](./index.html)을 열면 5종 세트가 한 페이지에 표시됩니다. 상단 또는 각 카드의 **리스트 / 뷰 / 쓰기** 버튼으로 화면을 전환하거나, 목록에서 글을 클릭해 뷰 화면으로 이동하고, **글쓰기** 버튼으로 새 글을 작성해 목록에 반영할 수 있습니다.

**커스텀**에서는 게시판 제목, 보조 설명, 배경색·글자색·강조색·제목 크기·모서리, 작성일·고정 배지·검색창 표시 여부를 실시간으로 편집하고 현재 브라우저의 `localStorage`에 고유 ID별로 저장할 수 있습니다.

## CMS 공용 컴포넌트 적용

- [TenantNotice](../../apps/client/templates/shared/notice/TenantNotice.tsx): `NoticeBoardProps`·`PublicPostList`·`PublicPostDetail`·`PublicBoard` 계약을 받아 `resolveNotice`로 3종 화면(`list`·`view`·`write`)을 렌더링합니다.
- [Notice](../../apps/client/templates/shared/notice/Notice.tsx): `CleanFintechNotice`, `CardArchiveNotice`, `ClinicSidebarNotice`, `DarkTimelineNotice`, `NewsroomArchiveNotice` 5종을 독립 내보내기합니다.

저장소 루트에서 `node docs/notice-lab/build.cjs`를 실행하면 비교 페이지를 다시 빌드합니다.
