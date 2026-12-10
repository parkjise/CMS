"""페이지 관리 (T-237, 페이지 관리 기획서 PM-01 · PM-02 · PART C 2번)."""

import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator

from app.schemas.section import SectionResponse

TITLE_MAX = 30
SEO_TITLE_MAX = 60
SEO_DESCRIPTION_MAX = 160
URL_MAX = 500
MSG_URL_FORMAT = "http:// 또는 https:// 로 시작하는 주소를 입력해 주세요."


def _check_url(value: str | None) -> str | None:
    """빈 값("")은 지우기 — 그 밖에는 공백 없는 http(s) 주소만 (T-268)"""
    if not value:
        return value
    if not value.startswith(("http://", "https://")) or any(c.isspace() for c in value):
        raise ValueError(MSG_URL_FORMAT)
    if not value.split("://", 1)[1].split("/", 1)[0]:
        raise ValueError(MSG_URL_FORMAT)
    return value


def _strip(value: str | None) -> str | None:
    return value.strip() if isinstance(value, str) else value


class PageResponse(BaseModel):
    model_config = {"from_attributes": True}

    id: uuid.UUID
    page_key: str
    title: str
    # TEMPLATE | CUSTOM
    origin: str
    parent_key: str | None
    show_in_menu: bool
    is_public: bool
    display_order: int
    seo_title: str | None
    seo_description: str | None
    og_image_url: str | None
    noindex: bool
    canonical_url: str | None = None
    section_count: int = 0
    updated_at: datetime
    deleted_at: datetime | None = None
    # 트리 · 여러 단계 주소 (T-267) — page_key 는 전체 경로, slug 는 마지막 한 단계
    slug: str = ""
    depth: int = 0
    # 수정자 (T-267) — 사용자 이메일
    updated_by_email: str | None = None
    # 발행 상태 (T-267) — published · changed(발행 뒤 바뀜) · unpublished · none
    publish_status: str = "none"
    # 언어 (T-284) — 원문 페이지면 source_page_id 없음
    locale: str = "ko"
    source_page_id: uuid.UUID | None = None
    # 접근 권한 (T-305, PM-02) — 비밀번호 자체는 내보내지 않는다
    access_level: str = "PUBLIC"
    has_access_password: bool = False
    # 잠글 수 없는 이유 (홈 · 게시판 페이지) — 잠글 수 있으면 None
    access_lock_problem: str | None = None


class PageLimits(BaseModel):
    plan: str
    # None = 제한 없음
    limit: int | None
    used: int
    can_create: bool
    reason: str | None = None


class PageListResponse(BaseModel):
    # CUSTOM_PAGES 스위치 — 꺼져 있으면 목록만 보이고 추가 · 수정은 403
    enabled: bool
    pages: list[PageResponse]
    # 휴지통 — 직접 만든 페이지만
    trash: list[PageResponse]
    limits: PageLimits
    # 방문자 회원 기능 — 꺼져 있으면 접근 권한 '회원만'을 고를 수 없다 (T-305)
    member_enabled: bool = False


class _PageFields(BaseModel):
    parent_key: str | None = Field(default=None, max_length=200)
    show_in_menu: bool | None = None
    is_public: bool | None = None
    seo_title: str | None = Field(default=None, max_length=SEO_TITLE_MAX)
    seo_description: str | None = Field(default=None, max_length=SEO_DESCRIPTION_MAX)
    og_image_url: str | None = Field(default=None, max_length=500)
    noindex: bool | None = None
    # 고급 탭 (T-268) — "" = 지우기
    canonical_url: str | None = Field(default=None, max_length=URL_MAX)

    @field_validator(
        "seo_title", "seo_description", "og_image_url", "parent_key", "canonical_url"
    )
    @classmethod
    def _strip_text(cls, value: str | None) -> str | None:
        return _strip(value)

    @field_validator("canonical_url")
    @classmethod
    def _canonical(cls, value: str | None) -> str | None:
        return _check_url(value)


class PageCreate(_PageFields):
    title: str = Field(..., max_length=TITLE_MAX)
    page_key: str = Field(..., max_length=50)
    # 추천 구성 (T-247) — GET /pages/recipes 의 key, 없으면 빈 페이지
    recipe: str | None = Field(default=None, max_length=50)
    # 언어 (T-284) — 기본 언어가 아니면 그 언어 홈 아래 /{lang}/… 로
    locale: str | None = Field(default=None, max_length=5)

    @field_validator("title")
    @classmethod
    def _title(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("페이지 이름을 입력해 주세요.")
        return value

    @field_validator("page_key")
    @classmethod
    def _key(cls, value: str) -> str:
        return value.strip()


class PageUpdate(_PageFields):
    """None = 바꾸지 않음. parent_key · 텍스트는 "" 로 지운다."""

    title: str | None = Field(default=None, max_length=TITLE_MAX)
    page_key: str | None = Field(default=None, max_length=50)
    # 접근 권한 (T-305) — PASSWORD 로 처음 바꿀 때는 access_password 필수,
    # 이미 비밀번호가 있으면 비워 두면 그대로
    access_level: Literal["PUBLIC", "MEMBERS", "PASSWORD"] | None = None
    access_password: str | None = Field(default=None, max_length=100)

    @field_validator("title")
    @classmethod
    def _title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        if not value:
            raise ValueError("페이지 이름을 입력해 주세요.")
        return value

    @field_validator("page_key")
    @classmethod
    def _key(cls, value: str | None) -> str | None:
        return _strip(value)


class PageDuplicate(_PageFields):
    """설정 칸은 원본 값을 덮어쓴다 (T-268). parent_key 는 안 쓴다 — 원본의 형제로"""

    title: str = Field(..., max_length=TITLE_MAX)
    page_key: str = Field(..., max_length=50)

    @field_validator("title")
    @classmethod
    def _title(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("페이지 이름을 입력해 주세요.")
        return value

    @field_validator("page_key")
    @classmethod
    def _key(cls, value: str) -> str:
        return value.strip()


class PageUnlockRequest(BaseModel):
    """홈페이지 비밀번호 페이지 열기 (T-305)"""

    page_key: str = Field(..., max_length=200)
    password: str = Field(..., min_length=1, max_length=100)


class PageUnlockResponse(BaseModel):
    # 요청 헤더 X-Page-Access 로 보낸다
    token: str
    expires_in: int


class PageOrderUpdate(BaseModel):
    ids: list[uuid.UUID] = Field(..., min_length=1, max_length=200)


class PageRecipe(BaseModel):
    """페이지 추가의 추천 구성 (T-247)"""

    key: str
    label: str
    # 넣을 섹션 이름 — 순서대로
    sections: list[str]


class PageKeyCheckResponse(BaseModel):
    available: bool
    # 쓸 수 없는 이유 — 화면에 그대로 보인다
    reason: str | None = None


class PageUsageSection(BaseModel):
    id: uuid.UUID
    label: str
    page_key: str


class PageUsageResponse(BaseModel):
    """이 페이지를 가리키는 곳 (T-242) — 지우기 · 주소 변경 전 안내"""

    # 저장한 메뉴에서 이 페이지로 가는 메뉴 이름
    menu: list[str]
    # 값에 이 페이지 주소가 든 섹션 (다른 페이지)
    sections: list[PageUsageSection]


class PageDraftSection(SectionResponse):
    """편집기 트리 · 캔버스용 섹션 (T-269) — 위젯 계층 · 디자인 · 데이터 연결 칸."""

    style: dict[str, Any] = Field(default_factory=dict)
    data_source: dict[str, Any] | None = None
    schema_version: int = 1
    parent_section_id: uuid.UUID | None = None


class PageDraftResponse(BaseModel):
    """GET /pages/{id}/draft (T-269, 계획서 E-2) — 페이지 + 초안 섹션 한 번에."""

    page: PageResponse
    sections: list[PageDraftSection]
    # 마지막 페이지 버전 번호 (T-271 상태 줄) — 기록이 없으면 None
    version: int | None = None


class PageStructureItem(BaseModel):
    id: uuid.UUID
    parent_section_id: uuid.UUID | None = None


class PageStructureUpdate(BaseModel):
    """PUT /pages/{id}/structure (T-270) — 트리를 위에서 읽은 순서 = 화면 순서."""

    items: list[PageStructureItem] = Field(..., max_length=500)


class PagePublishRequest(BaseModel):
    """POST /pages/publish (T-275) — 발행할 페이지 주소들 (인라인 [저장 후 발행]도)."""

    page_keys: list[str] = Field(default_factory=list, max_length=200)
    # 인라인 편집은 고친 섹션만 안다 — 그 섹션들이 있는 페이지를 발행 (T-275)
    section_ids: list[uuid.UUID] = Field(default_factory=list, max_length=500)
    memo: str | None = Field(None, max_length=200)


class PagePublishResponse(BaseModel):
    published: list[str]


class PageUnpublishRequest(BaseModel):
    """발행 취소 — previous: 이전 발행본으로 / hide: 비공개"""

    mode: Literal["previous", "hide"]
    memo: str | None = Field(None, max_length=200)


class PagePublicationItem(BaseModel):
    status: str
    version: int | None
    memo: str | None
    published_by_email: str | None
    created_at: datetime


# ── 버전 비교 · 롤백 · 발행 전 검사 (T-276, PM-06 ②) ──────────────────────


class PageVersionItem(BaseModel):
    version: int
    # publish · auto · rollback · backup(되돌리기 전 초안 보관) · migration(처음 버전)
    source: str
    memo: str | None
    author_email: str | None
    section_count: int
    created_at: datetime


class PageVersionsResponse(BaseModel):
    """버전 목록 — 지금 공개 버전 · 지금 초안과 같은 버전(없으면 초안에 바뀐 것 있음)"""

    published_version: int | None
    draft_version: int | None
    versions: list[PageVersionItem]


class PageDiffField(BaseModel):
    field_key: str
    before: str | None
    after: str | None


class PageDiffRename(BaseModel):
    before: str | None
    after: str | None


class PageDiffSection(BaseModel):
    id: str
    label: str | None
    section_type: str | None
    change: Literal["added", "removed", "changed"]
    fields: list[PageDiffField]
    style_changed: bool
    visibility: Literal["shown", "hidden"] | None
    moved: bool
    parent_changed: bool
    renamed: PageDiffRename | None


class PageDiffSummary(BaseModel):
    added: int
    removed: int
    changed: int
    unchanged: int


class PageDiffResponse(BaseModel):
    """base 에서 target 으로 바뀐 것 — 버전 번호 또는 'draft'"""

    base: str
    target: str
    sections: list[PageDiffSection]
    summary: PageDiffSummary


class PageCheckIssue(BaseModel):
    level: Literal["error", "warning"]
    code: str
    message: str
    page_key: str
    section_id: str | None
    section_label: str | None
    field_key: str | None


class PageCheckResponse(BaseModel):
    errors: list[PageCheckIssue]
    warnings: list[PageCheckIssue]


class PageRollbackRequest(BaseModel):
    version: int = Field(ge=1)
    # 되돌린 뒤 바로 발행 (기본) — 끄면 초안까지만
    publish: bool = True
    memo: str | None = Field(default=None, max_length=200)


class PageRollbackResponse(BaseModel):
    published_version: int | None
    backup_version: int | None
    # 발행 전 검사 오류 — 있으면 초안까지만 되돌리고 발행하지 않았다
    errors: list[PageCheckIssue]
