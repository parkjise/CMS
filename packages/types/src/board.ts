/** 게시판 · 게시글 (T-139, 게시판 모듈 기획서 8 · 9장) */

export type PostStatus = 'DRAFT' | 'PUBLISHED' | 'PRIVATE'

/** Tiptap 노드 (T-143) — 서버가 허용 목록으로 검사한 값. HTML 을 저장하지 않는다 */
export interface RichNode {
  type: string
  attrs?: Record<string, unknown>
  marks?: { type: string; attrs?: Record<string, unknown> }[]
  content?: RichNode[]
  text?: string
}

/** 이전 본문 블록 — 기존 글 · 샘플. p 는 줄바꿈 · **굵게** 만 */
export type BodyBlock =
  | { type: 'p'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'image'; src: string; alt: string }

/** 게시판 칸 타입 (T-142-A) */
export type FieldType =
  | 'TEXT'
  | 'TEXTAREA'
  | 'NUMBER'
  | 'DATE'
  | 'SELECT'
  | 'MULTI_SELECT'
  | 'BOOLEAN'
  | 'RATING'
  | 'IMAGE'
  | 'PHONE'
  | 'EMAIL'
  | 'URL'
  /** 서식 글 — 콘텐츠 유형 칸 전용 (T-277), 값은 본문과 같은 노드 목록 */
  | 'RICH_TEXT'
  /** 동영상 주소(유튜브 · 비메오 · mp4) — 콘텐츠 유형 칸 전용 (T-277) */
  | 'VIDEO'
  /** 올린 파일 — 콘텐츠 유형 칸 전용 (T-277), 값은 {name, url, size} */
  | 'FILE'
  /** 다른 콘텐츠 고르기 — 콘텐츠 유형 칸 전용 (T-278), 값은 콘텐츠 id 목록 */
  | 'REFERENCE'
  /** 같은 모양 줄 여러 개 — 콘텐츠 유형 칸 전용 (T-278), 값은 줄 목록 */
  | 'GROUP'

export interface FieldOption {
  value: string
  label: string
}

export interface BoardField {
  id: string
  board_id: string
  field_key: string
  label: string
  field_type: FieldType
  is_required: boolean
  is_visible: boolean
  help_text: string
  placeholder: string
  default_value: unknown
  options: FieldOption[]
  min: number | null
  max: number | null
  /** 관리자 글 목록에 값을 보여 줄지 */
  show_in_list: boolean
  display_order: number
  deleted_at: string | null
  /** 값이 있는 글 수 (휴지통 글 포함) */
  value_count: number
  /** 선택지마다 그 값을 쓰는 글 수 (휴지통 글 포함, T-180) — 선택지 칸만 */
  choice_counts?: Record<string, number>
  /** 콘텐츠 참조 칸 (T-278) — 고를 수 있는 유형 · 여러 개 */
  target_type_id?: string | null
  multiple?: boolean
  /** 반복 그룹 칸 (T-278) — 한 줄의 칸 */
  sub_fields?: ContentGroupSubField[]
}

/** 반복 그룹 안 칸 종류 (T-278) — 한 줄에 넣는 짧은 값만 */
export type GroupSubFieldType = 'TEXT' | 'TEXTAREA' | 'NUMBER' | 'DATE' | 'SELECT' | 'BOOLEAN' | 'IMAGE' | 'URL'

/** 반복 그룹의 칸 한 개 (T-278) — 키는 그룹 안에서 하나 */
export interface ContentGroupSubField {
  key: string
  label: string
  field_type: GroupSubFieldType
  is_required: boolean
  /** 고르기 칸만 */
  choices?: FieldOption[]
}

/** 새 게시판 유형별 추천 칸 (T-183) — 게시판을 만들 때 함께 만든다 */
export interface BoardPresetField {
  key: string
  label: string
  field_type: FieldType
  choices: string[]
  show_in_list: boolean
  /** 고르지 않아도 늘 만든다 — 리뷰형 별점 (T-218) */
  always?: boolean
}

/** 값이 있는 칸의 유형 바꾸기 미리보기 (T-182) */
export interface FieldConvertPreview {
  field_type: FieldType
  total: number
  convertible: number
  failed: number
  samples: { post_id: string; title: string; before: string; after: string }[]
  /** 앞에서부터 20개까지 */
  failures: { post_id: string; title: string; before: string; reason: string }[]
  /** 선택지 칸으로 바꾸면 쓰게 될 선택지 */
  choices: FieldOption[]
  /** 기본값을 그대로 옮길 수 있는지 — false 면 비워진다 */
  default_value_kept: boolean
}

export interface FieldConvertResult {
  converted: number
  cleared: number
  field: BoardField
}

/** 글 본문 한 칸 — 새 글은 RichNode, 기존 글 · 샘플은 BodyBlock */
export type BodyNode = BodyBlock | RichNode

export type BoardType = 'LIST' | 'GALLERY' | 'FAQ' | 'CARD' | 'WEBZINE' | 'REVIEW' | 'QNA'
export type BoardStatus = 'ACTIVE' | 'INACTIVE'
export type BoardSortOrder = 'LATEST' | 'OLDEST' | 'TITLE'

export type BoardColumnSize = 'narrow' | 'normal' | 'wide'
export interface BoardColumnLayout {
  key: string
  size: BoardColumnSize
}

/** 게시판 디자인 (T-148) — 유형에 맞는 값만 화면에 쓴다 */
export interface BoardDesign {
  list_layout?: 'inline' | 'columns'
  list_column_layout?: BoardColumnLayout[]
  columns: 2 | 3 | 4
  image_ratio: '1:1' | '4:3' | '16:9'
  show_date: boolean
  show_image: boolean
  show_summary: boolean
  /** 웹진형 요약 글자 수 (T-217) — 없으면 120 */
  summary_length?: 60 | 120 | 200
  faq_single_open: boolean
  faq_first_open: boolean
  /** 목록 위아래 표시 (T-220) — 없으면 켜짐 */
  show_pin_badge?: boolean
  show_total?: boolean
  show_search?: boolean
  show_pagination?: boolean
}

/** 게시판 권한 (T-150) — 글쓰기 MEMBER 는 로그인한 방문자 회원도 (T-150-B) */
export type BoardReadAccess = 'PUBLIC' | 'MEMBER'
export type BoardWriteAccess = 'ADMIN' | 'MEMBER'
export interface BoardPermissions {
  read: BoardReadAccess
  write: BoardWriteAccess
}

/** 운영 설정 (T-151-A) */
export interface BoardOperation {
  /** 회원이 비밀글을 쓸 수 있는지 — 꺼도 이미 쓴 비밀글은 그대로 비밀 */
  allow_secret: boolean
  /** 회원 새 글을 관리자 화면에 실시간으로 알린다 */
  notify_new_post: boolean
  /** 비로그인 방문자도 이름 · 글 비밀번호로 쓴다 (T-151-B) */
  allow_guest: boolean
  /** 처리 안 된 신고가 이 수가 되면 자동 비공개, 0 은 숨기지 않음 (T-175, 없으면 5) */
  report_hide_count?: ReportHideCount
}

export type ReportHideCount = 0 | 3 | 5 | 10

/** 권한 탭 — 회원 값을 고를 수 없는 이유, 고를 수 있으면 null */
export interface PermissionOptions {
  member_read_blocked: string | null
  member_write_blocked: string | null
}

export interface Board {
  /** 게시판 자체 설정의 수정 시각 (글 수정 시각과 별개) */
  updated_at: string
  id: string
  name: string
  slug: string
  description: string
  board_type: BoardType
  status: BoardStatus
  system_key: string | null
  /** 콘텐츠형 게시판 (CM-01, T-249) — 게시글 관리의 '콘텐츠형 게시판만' */
  is_content?: boolean
  post_count: number
  /** 공지 · 메인 최신 공지에 아직 샘플 글이 보이는지 */
  has_samples: boolean
  deleted_at: string | null
  /** 휴지통 게시판 (T-196) — 이 시각 뒤 자동 영구 삭제, 휴지통에 넣은 사람 */
  purge_at?: string | null
  deleted_by?: string | null
  sort_order: BoardSortOrder
  /** null 이면 유형별 기본값 (목록 10 · 갤러리 12 · FAQ 20) */
  page_size: number | null
  seo_title: string
  seo_description: string
  seo_index: boolean
  design: BoardDesign
  permissions: BoardPermissions
  operation: BoardOperation
  /** 2단계 메뉴 (T-216) — 페이지 묶음 키, "" 이면 상단 메뉴 */
  menu_parent?: string
}

/** 게시판 카테고리 — 1단계 분류 (T-149) */
export interface BoardCategory {
  id: string
  board_id: string
  name: string
  /** 끄면 홈페이지 분류 탭에서만 빠진다 */
  is_active: boolean
  display_order: number
  /** 이 분류의 글 수 (휴지통 글 제외) */
  post_count: number
  /** 상위 분류 — 없으면 1단계 (T-179) */
  parent_id?: string | null
}

/** 홈페이지 분류 탭 — 사용 중인 분류만 */
export interface PublicCategory {
  id: string
  name: string
  /** 상위 분류 — 없으면 1단계. 숨긴 상위의 하위는 오지 않는다 (T-179) */
  parent_id?: string | null
}

/** 휴지통 게시판을 영구 삭제하면 함께 지워지는 수 (T-228) — 글은 휴지통 글까지 */
export interface BoardPurgePreview {
  posts: number
  fields: number
  categories: number
  attachments: number
}

/** 게시판 추가 한도 — limit 이 null 이면 제한 없음 (기획서 4장) */
export interface BoardLimits {
  plan: string
  limit: number | null
  used: number
  can_create: boolean
  reason: string | null
}

export interface PostListItem {
  id: string
  board_id: string
  title: string
  status: PostStatus
  is_pinned: boolean
  /** 비밀글 (T-151-A) */
  is_secret?: boolean
  /** 문의형 답변 시각 — 있으면 "답변 완료" (T-219) */
  answered_at?: string | null
  published_at: string | null
  created_at: string
  updated_at: string
  deleted_at: string | null
  /** 휴지통 글 (T-196) — 이 시각 뒤 자동 영구 삭제, 휴지통에 넣은 사람 */
  purge_at?: string | null
  deleted_by?: string | null
  custom_data?: Record<string, unknown>
  /** 분류 (T-149) — 없으면 null */
  category_id?: string | null
  /** 홈페이지에서 쓴 회원 (T-150-B) — 관리자 글은 null */
  author_member_id?: string | null
  author_member_name?: string | null
  /** 비회원 글의 이름 (T-151-B) */
  guest_name?: string | null
  /** 첨부 파일이 있는 글 — 목록의 📎 (T-197) */
  has_attachments?: boolean
}

/** 글에 붙인 파일 (T-194) — url 로 원래 이름 그대로 내려받는다 */
export interface PostAttachment {
  id: string
  name: string
  size: number
  url: string
  content_type: string
}

export interface Post extends PostListItem {
  body: BodyNode[]
  /** 첨부 파일 (T-194) */
  attachments?: PostAttachment[]
  /** 필드 값 {field_key: 값} (T-142-A) */
  custom_data: Record<string, unknown>
  /** 문의형 관리자 답변 (T-219) */
  answer?: string | null
}

/** 글의 이전 버전 한 줄 (T-191) — 고치기 직전 내용 */
export interface PostVersion {
  id: string
  title: string
  status: PostStatus
  /** 이 내용이 저장돼 있던 시각 */
  saved_at: string
  /** 다른 내용으로 바뀐 시각 */
  replaced_at: string
  /** 바꾼 관리자 이메일 — 지운 계정은 "삭제된 계정" */
  editor: string
}

export interface PostVersionDetail extends PostVersion {
  body: BodyNode[]
  custom_data: Record<string, unknown>
  category_id: string | null
  is_pinned: boolean
  is_secret: boolean
}

/** 전체 글 목록 한 줄 (BM-05, T-140-C) */
export interface PostOverviewItem extends PostListItem {
  board_name: string
}

export interface PostOverviewList {
  total: number
  page: number
  size: number
  items: PostOverviewItem[]
}

export type PostBulkAction = 'PUBLISH' | 'PRIVATE' | 'TRASH' | 'RESTORE'

/** 다른 게시판으로 글 옮기기 (T-184) — 분류는 받을 게시판의 것, null 이면 분류 없음 */
export interface PostMoveInput {
  post_ids: string[]
  target_board_id: string
  category_id: string | null
}

export interface PostMovePreview {
  posts: number
  target_name: string
  /** 값이 따라가는 칸 · 받을 게시판에 맞는 칸이 없어 빠지는 칸 (칸 이름별 글 수) */
  carried: { label: string; posts: number }[]
  dropped: { label: string; posts: number }[]
  blocked_count: number
  /** 앞에서부터 20개까지 */
  blocked: { post_id: string; title: string; reason: string }[]
}

export interface PostMoveResult {
  moved: number
  values_dropped: number
}

export interface PostList {
  total: number
  page: number
  size: number
  items: PostListItem[]
}

/** 홈페이지에 나가는 새 게시판 (T-140-B) — 메뉴 · /b/{slug} 화면 */
export interface PublicBoard {
  id: string
  name: string
  slug: string
  description: string
  board_type: BoardType
  page_size?: number | null
  seo_title?: string
  seo_description?: string
  seo_index?: boolean
  design?: BoardDesign
  /** 회원만 읽기면 MEMBER — 글을 로그인 뒤 브라우저에서 읽는다 (T-150) */
  read_access?: BoardReadAccess
  /** 회원도 쓰면 MEMBER — 홈페이지 회원 글쓰기 (T-150-B) */
  write_access?: BoardWriteAccess
  /** 회원 글쓰기 폼에 비밀글 체크 (T-151-A) */
  allow_secret?: boolean
  /** 비회원 글쓰기 (T-151-B) */
  allow_guest?: boolean
  /** 2단계 메뉴 (T-216) — 이 페이지 묶음의 하위 탭에 넣는다, 비면 상단 메뉴 */
  menu_parent?: string
  /** 사용 중인 분류 (T-149) — 없으면 탭을 그리지 않는다 */
  categories?: PublicCategory[]
  /** FAQ 구조화 데이터 (T-221, 사이트 관리 AEO) — 화면에 보이는 질문만 넣는다 */
  faq_jsonld?: boolean
}

export interface PublicPostItem {
  id: string
  title: string
  is_pinned: boolean
  published_at: string
  /** 갤러리 썸네일 — 본문의 첫 사진 */
  thumbnail?: string | null
  /** 문의형만 — 답변 완료 true · 대기 false, 다른 유형은 없음 (T-219) */
  answered?: boolean | null
  /** FAQ 게시판 목록에만 — 답변을 펼쳐 보여 준다 */
  body?: BodyNode[] | null
  /** 비밀글이면 제목만 — 요약 · 사진 · 본문이 없다 (T-151-A) */
  is_secret?: boolean
  /** 비회원 글 — 글 비밀번호로 고치거나 지운다 (T-151-B) */
  is_guest?: boolean
  /** 카드형 목록에만 */
  summary?: string | null
  card_fields?: PublicFieldValue[] | null
  /** 목록형 · 갤러리 · FAQ의 제목/질문 아래에 표시할 칸 (T-160) */
  list_fields?: PublicFieldValue[] | null
  category_id?: string | null
  /** 첨부 파일이 있는 글 — 목록의 📎 (T-197) */
  has_attachments?: boolean
}

export interface PublicListColumn {
  size?: BoardColumnSize
  key: string
  label: string
  field_type: FieldType
}

export interface PublicPostList {
  list_columns?: PublicListColumn[] | null
  /** 리뷰형만 — 평균 별점 · 후기 수 (T-218) */
  rating_summary?: { average: number; count: number } | null
  total: number
  page: number
  size: number
  /** 검색과 관계없이 공개 글이 있는지 — 없으면 화면이 샘플을 보여 준다 */
  has_posts: boolean
  items: PublicPostItem[]
}

/** 게시판 연결 섹션의 글 (T-243) — 비밀글은 오지 않는다. 칸 매핑은 고정 */
export interface PublicSectionPost {
  id: string
  title: string
  published_at: string
  category_id: string | null
  /** 본문 앞부분 글자 */
  summary: string
  /** 본문 첫 사진 */
  thumbnail: string | null
  /** FAQ 로 보여 줄 때만 */
  body: BodyNode[] | null
  /** 글 목록에 표시로 고른 칸 — 직책 · 연도 같은 짧은 값 */
  fields: PublicFieldValue[]
}

/** 이 게시판을 보여 주는 섹션 (T-243 사용 위치) */
export interface BoardUsageSection {
  section_id: string
  section_type: string
  label: string
  page_key: string
  page_title: string
  is_active: boolean
}

/** 콘텐츠형 게시판 프리셋 (T-243) — 섹션으로만 보여 주는 게시판 */
export interface BoardContentPreset {
  key: string
  name: string
  description: string
  board_type: BoardType
  fields: BoardPresetField[]
}

/** 사이트맵 한 줄 (T-140-C) */
export interface PublicSitemapPost {
  board_slug: string
  is_system: boolean
  id: string
  updated_at: string
}

/** 글 상세에 보여 줄 칸 — 선택지는 이름으로, 숨긴 칸 · 빈 칸은 없음 (T-142-B-2) */
export interface PublicFieldValue {
  key: string
  label: string
  field_type: FieldType
  /** 서식 글(RICH_TEXT, T-277)은 노드 목록, 파일(FILE)은 {name, url, size},
   * 콘텐츠 참조(REFERENCE, T-278)는 보여 줄 수 있는 콘텐츠, 반복 그룹(GROUP)은 줄 목록 */
  value:
    | string
    | number
    | boolean
    | string[]
    | BodyNode[]
    | PublicFileValue
    | PublicReferenceValue[]
    | PublicGroupCell[][]
}

/** 콘텐츠 참조 칸 공개 값 (T-278) — 공개된 콘텐츠만 */
export interface PublicReferenceValue {
  id: string
  title: string
  summary: string
  thumbnail: string | null
}

/** 반복 그룹 한 줄의 칸 (T-278) — 값이 있는 칸만, 고르기 칸은 이름 */
export interface PublicGroupCell {
  key: string
  label: string
  field_type: FieldType
  value: string | number | boolean
}

/** 파일 칸 공개 값 (T-277) */
export interface PublicFileValue {
  name: string
  url: string
  size: number
}

export interface PublicPost extends Omit<PublicPostItem, 'body'> {
  body: BodyNode[]
  fields?: PublicFieldValue[]
  /** 비밀글인데 작성 회원이 아니면 true — 본문 · 칸이 비어 있다 (T-151-A) */
  locked?: boolean
  /** 첨부 파일 (T-194) — 잠긴 비밀글이면 빈 목록 */
  attachments?: PostAttachment[]
  /** 문의형 관리자 답변 (T-219) — 잠긴 비밀글이면 비어 있다 */
  answer?: string | null
  answered_at?: string | null
  prev_id: string | null
  next_id: string | null
}

/** 홈페이지 회원이 쓴 글 — 고치기 화면 · 저장 결과 (T-150-B) */
export interface MemberPost {
  id: string
  title: string
  /** 글자만 — 빈 줄로 문단 */
  content: string
  category_id: string | null
  is_secret?: boolean
  /** 리뷰형 별점 (T-218) */
  rating?: number | null
}

/** 비밀번호를 확인한 비회원 글 (T-151-B) */
export interface GuestPost extends MemberPost {
  guest_name: string
  body: BodyNode[]
  fields: PublicFieldValue[]
  /** 문의형 답변 (T-219) */
  answer?: string | null
  answered_at?: string | null
}

export type ReportReason = 'SPAM' | 'ABUSE' | 'PRIVACY' | 'OTHER'
export type ReportAction = 'DISMISS' | 'PUBLISH' | 'HIDE' | 'DELETE'

/** 신고된 글 한 줄 — 처리하지 않은 신고만 (T-151-B) */
export interface ReportedPost {
  post_id: string
  board_id: string
  board_name: string
  title: string
  status: PostStatus
  deleted: boolean
  report_count: number
  reasons: Partial<Record<ReportReason, number>>
  details: string[]
  latest_at: string
}

/** 여러 원본 카테고리를 한 대상에 합친다 (T-168). */
export interface BoardCategoryMergeInput {
  source_ids: string[]
  target_id: string
}

export interface BoardCategoryMergeResult {
  merged: number
  moved: number
}

/** 사업체 변경 기록 종류 필터 (T-186) — 게시판 · 글 · 칸과 카테고리 */
export type AuditLogKind = 'board' | 'post' | 'setup'

/** 사업체 변경 기록 한 줄 (T-186) — IP · 원본 값은 오지 않는다. */
export interface AuditLogEntry {
  id: string
  action: string
  target_type: string
  /** 계정 이메일 · '운영사' · '삭제된 계정' */
  actor: string
  board_name: string | null
  target_name: string | null
  count: number | null
  created_at: string
}

export interface AuditLogList {
  items: AuditLogEntry[]
  total: number
  page: number
  limit: number
}
