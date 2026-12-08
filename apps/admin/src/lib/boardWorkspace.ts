export type BoardSection =
  | 'design'
  | 'fields'
  | 'categories'
  | 'permissions'
  | 'operation'
  | 'settings'
export const BOARD_CONTEXT_KEY = 'cms-board-management-context'
export const BOARD_SECTION_TITLES: Record<string, string> = {
  posts: '게시글 관리',
  settings: '게시판 환경설정',
  fields: '필드 관리',
  categories: '카테고리 관리',
  design: '게시판 디자인',
  permissions: '권한 관리',
  operation: '운영 설정',
  connection: '홈페이지 연결',
}
export const BOARD_SECTION_HELP: Record<string, string> = {
  posts: '선택한 게시판의 글을 작성·수정하고 공개 상태와 공지 여부를 관리하세요.',
  settings: '게시판의 이름, 설명과 검색 노출을 설정하세요.',
  fields:
    '기본 필드만으로도 사용할 수 있습니다. 추가 정보가 필요할 때 사용자 정의 필드를 구성하세요.',
  categories: '게시글을 분류할 카테고리를 추가하고 표시 여부와 순서를 관리하세요.',
  design:
    '게시글은 유지하면서 레이아웃과 표시 옵션을 변경하세요. 오른쪽에서 저장 전 샘플을 확인할 수 있습니다.',
  permissions:
    '게시판의 읽기·작성 권한을 설정하세요. 회원 기능과 업종에 따른 제한은 그대로 적용됩니다.',
  operation: '비밀글, 새 글 알림과 비회원 글쓰기 등 게시판의 운영 정책을 설정하세요.',
  connection: '게시판 주소와 사용 여부, 홈페이지 메뉴 표시를 설정하세요.',
}
