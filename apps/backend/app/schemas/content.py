"""독립 콘텐츠 관리 — 유형 · 칸 (T-253, 콘텐츠 관리 기획서 CM-03 · 6장)."""

import uuid
from datetime import datetime
from typing import Annotated, Any, Literal

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    field_validator,
    model_validator,
)

from app.schemas.board import (
    MAX_FIELD_OPTIONS,
    FieldKey,
    FieldLabel,
    FieldOption,
    PostBody,
    _unique_options,
)
from app.schemas.section import SectionSettingUpdate

TYPE_NAME_MAX = 40
TYPE_DESCRIPTION_MAX = 200

# 게시판 칸 종류에서 별점(리뷰형 게시판 전용)만 빼고 콘텐츠 전용 칸을 더한다
# (T-277 · 278):
# 서식 글(RICH_TEXT — 본문과 같은 노드 JSON)
# · 동영상(VIDEO — 유튜브 · 비메오 · mp4 주소)
# · 파일(FILE — 올린 파일, 게시판 첨부와 같은 검사)
# · 콘텐츠 참조(REFERENCE — 다른 콘텐츠 id 목록) · 반복 그룹(GROUP — 줄 목록) (T-278)
ContentFieldType = Literal[
    "TEXT",
    "TEXTAREA",
    "RICH_TEXT",
    "VIDEO",
    "FILE",
    "NUMBER",
    "DATE",
    "SELECT",
    "MULTI_SELECT",
    "BOOLEAN",
    "IMAGE",
    "PHONE",
    "EMAIL",
    "URL",
    "REFERENCE",
    "GROUP",
]
# 반복 그룹 안 칸 (T-278) — 한 줄에 넣는 짧은 값만
# (그룹 · 참조 · 서식 글 · 파일은 안 됨)
GroupSubFieldType = Literal[
    "TEXT", "TEXTAREA", "NUMBER", "DATE", "SELECT", "BOOLEAN", "IMAGE", "URL"
]
MAX_GROUP_SUB_FIELDS = 10


def _strip(value: str | None) -> str | None:
    return value.strip() if isinstance(value, str) else value


class ContentFieldResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    field_key: str
    label: str
    field_type: str
    is_required: bool
    help_text: str
    placeholder: str
    default_value: Any
    field_options: dict[str, Any]
    display_order: int


class ContentTypeResponse(BaseModel):
    id: uuid.UUID
    type_key: str
    name: str
    description: str
    preset_key: str | None
    display_order: int
    # 끈 유형 — 새 콘텐츠 · 홈페이지 노출 없음 (T-277)
    is_active: bool = True
    # 칸 구성 버전 (T-278)
    schema_version: int = 1
    fields: list[ContentFieldResponse] = []
    item_count: int = 0
    published_count: int = 0
    updated_at: datetime
    deleted_at: datetime | None = None


class ContentTypeLimits(BaseModel):
    plan: str
    # None = 제한 없음
    limit: int | None
    used: int
    can_create: bool
    reason: str | None


class ContentPresetResponse(BaseModel):
    key: str
    name: str
    description: str
    fields: list[str]


class ContentTypeListResponse(BaseModel):
    enabled: bool
    types: list[ContentTypeResponse]
    trash: list[ContentTypeResponse]
    limits: ContentTypeLimits
    presets: list[ContentPresetResponse]


class ContentTypeCreate(BaseModel):
    """빈 유형은 이름 · 키 필수, 시작용 유형은 비우면 그 이름 · 키."""

    model_config = ConfigDict(extra="forbid")

    preset_key: str | None = Field(default=None, max_length=30)
    name: str | None = Field(default=None, max_length=TYPE_NAME_MAX)
    type_key: str | None = Field(default=None, max_length=100)
    description: str = Field(default="", max_length=TYPE_DESCRIPTION_MAX)

    _strip_text = field_validator("name", "type_key", "description")(_strip)


class ContentTypeUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, max_length=TYPE_NAME_MAX)
    type_key: str | None = Field(default=None, max_length=100)
    description: str | None = Field(default=None, max_length=TYPE_DESCRIPTION_MAX)
    # 켜기/끄기 (T-277)
    is_active: bool | None = None

    _strip_text = field_validator("name", "type_key", "description")(_strip)


class ContentFileResponse(BaseModel):
    """파일 칸에 올린 파일 (T-277) — 저장할 때 칸 값으로 {id} 를 보낸다."""

    id: uuid.UUID
    name: str
    size: int
    url: str
    content_type: str


class ContentTypeDuplicate(BaseModel):
    """유형 복제 (T-277) — 비우면 '이름 (복사)' · '키-copy'.

    칸만 복사하고 콘텐츠는 복사하지 않는다.
    """

    model_config = ConfigDict(extra="forbid")

    name: str | None = Field(default=None, max_length=TYPE_NAME_MAX)
    type_key: str | None = Field(default=None, max_length=100)

    _strip_text = field_validator("name", "type_key")(_strip)


class ContentSubFieldInput(BaseModel):
    """반복 그룹의 칸 한 개 (T-278) — 키는 그룹 안에서 하나, 만든 뒤 바꾸지 않는다."""

    model_config = ConfigDict(extra="forbid")

    key: FieldKey
    label: FieldLabel
    field_type: GroupSubFieldType
    is_required: bool = False
    options: list[FieldOption] | None = Field(
        default=None, max_length=MAX_FIELD_OPTIONS
    )

    @field_validator("options")
    @classmethod
    def _options(cls, value: list[FieldOption] | None) -> list[FieldOption] | None:
        return _unique_options(value)


class ContentFieldInput(BaseModel):
    """칸 전체 저장의 한 줄 — id 가 있으면 있던 칸, 없으면 새 칸."""

    model_config = ConfigDict(extra="forbid")

    id: uuid.UUID | None = None
    # 비우면 서버가 field_1 처럼 만든다. 있던 칸은 바꿀 수 없다
    field_key: FieldKey | None = None
    label: FieldLabel
    field_type: ContentFieldType
    is_required: bool = False
    help_text: str = Field(default="", max_length=200)
    placeholder: str = Field(default="", max_length=100)
    default_value: Any = None
    options: list[FieldOption] | None = Field(
        default=None, max_length=MAX_FIELD_OPTIONS
    )
    min: float | None = None
    max: float | None = None
    # 콘텐츠 참조 (T-278) — 고를 수 있는 유형 · 여러 개
    target_type_id: uuid.UUID | None = None
    multiple: bool = False
    # 반복 그룹 (T-278) — 한 줄의 칸
    sub_fields: list[ContentSubFieldInput] | None = Field(
        default=None, max_length=MAX_GROUP_SUB_FIELDS
    )

    @field_validator("options")
    @classmethod
    def _options(cls, value: list[FieldOption] | None) -> list[FieldOption] | None:
        return _unique_options(value)


class ContentFieldsUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    fields: list[ContentFieldInput] = Field(max_length=100)


class ContentSchemaChange(BaseModel):
    """칸 구성에서 달라진 점 한 가지 (T-278)."""

    # added · removed · type_changed · label_changed · required_on · required_off
    # · options_removed · options_added · reference_changed · multiple_off
    # · sub_added · sub_removed · sub_type_changed · reordered · detail_changed
    kind: str
    field_key: str | None = None
    label: str = ""
    # 그룹 안 칸 · 선택지 이름 등
    detail: str = ""


class ContentSchemaVersionResponse(BaseModel):
    version: int
    changes: list[ContentSchemaChange]
    field_count: int
    author_email: str | None
    created_at: datetime


class ContentSchemaListResponse(BaseModel):
    current: int
    versions: list[ContentSchemaVersionResponse]


class ContentImpactChange(ContentSchemaChange):
    """바꾸기 전 영향 (T-278) — 값이 있는 콘텐츠 수 · 이 칸을 쓰는 위젯 수."""

    items: int = 0
    published_items: int = 0
    widgets: int = 0
    # 저장할 수 없는 변경 — 이유는 message
    blocking: bool = False
    message: str = ""


class ContentFieldsImpactResponse(BaseModel):
    current_version: int
    # 저장하면 붙을 버전 — 바뀐 점이 없으면 지금 버전
    next_version: int
    changes: list[ContentImpactChange]
    # 이 유형을 보여 주는 섹션 (모든 칸을 함께 보여 준다)
    sections: list["ContentUsage"]
    blocked: bool


class ContentTypeOrderUpdate(BaseModel):
    ids: list[uuid.UUID] = Field(min_length=1, max_length=500)


# ── 항목 (T-254, CM-01 · 02) ──────────────────────────────────────────────

ITEM_TITLE_MAX = 100
ITEM_SUMMARY_MAX = 300
TAG_NAME_MAX = 30
CATEGORY_NAME_MAX = 30
MAX_ITEM_TAGS = 20

ItemStatus = Literal["DRAFT", "PUBLISHED"]
ItemTitle = Annotated[
    str,
    StringConstraints(strip_whitespace=True, min_length=1, max_length=ITEM_TITLE_MAX),
]
TagName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=TAG_NAME_MAX)
]
CategoryName = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True, min_length=1, max_length=CATEGORY_NAME_MAX
    ),
]


class ContentTagRef(BaseModel):
    id: uuid.UUID
    name: str


class ContentItemTypeRef(BaseModel):
    id: uuid.UUID
    type_key: str
    name: str


SEO_TITLE_MAX = 60
SEO_DESCRIPTION_MAX = 160


class ContentSeo(BaseModel):
    """SEO 메타 (T-279, CM-02) — 비우면 콘텐츠 제목 · 요약 · 대표 사진을 쓴다."""

    model_config = ConfigDict(extra="forbid")

    title: str = Field(default="", max_length=SEO_TITLE_MAX)
    description: str = Field(default="", max_length=SEO_DESCRIPTION_MAX)
    image: str | None = Field(default=None, max_length=500)
    # 검색엔진에 싣지 않기
    noindex: bool = False


class ContentItemResponse(BaseModel):
    id: uuid.UUID
    type: ContentItemTypeRef
    category_id: uuid.UUID | None
    category_name: str | None
    title: str
    summary: str
    body: list[dict[str, Any]]
    data: dict[str, Any]
    thumbnail_url: str | None
    seo: ContentSeo = ContentSeo()
    status: str
    published_at: datetime | None
    # 공개 중인데 공개본과 다른 새 초안 (T-287) — 발행 · 승인 뒤 홈페이지에 나온다
    has_draft: bool = False
    display_order: int
    tags: list[ContentTagRef]
    created_at: datetime
    updated_at: datetime
    deleted_at: datetime | None = None
    # 검색어가 걸린 곳 (T-279) — title · summary · body · fields, 검색할 때만
    matched: list[str] = []


class ContentItemCounts(BaseModel):
    all: int
    published: int
    draft: int
    trash: int
    # 열린 검토 요청이 있는 콘텐츠 (T-292)
    review: int = 0


class ContentItemListResponse(BaseModel):
    items: list[ContentItemResponse]
    total: int
    page: int
    size: int
    counts: ContentItemCounts


class ContentItemCreate(BaseModel):
    """초안은 필수 칸이 비어도 저장, 공개는 필수 칸까지 검사."""

    model_config = ConfigDict(extra="forbid")

    type_id: uuid.UUID
    title: ItemTitle
    summary: str = Field(default="", max_length=ITEM_SUMMARY_MAX)
    body: PostBody = []
    data: dict[str, Any] = {}
    thumbnail_url: str | None = Field(default=None, max_length=500)
    category_id: uuid.UUID | None = None
    # 태그 이름 — 없는 이름은 새로 만든다 (같은 이름은 띄어쓰기 · 대소문자 무시)
    tags: list[TagName] = Field(default=[], max_length=MAX_ITEM_TAGS)
    seo: ContentSeo | None = None
    status: ItemStatus = "DRAFT"


class ContentTranslationSave(BaseModel):
    """번역 저장 (T-285) — 번역하는 칸만, data 는 글자 칸(짧은 · 긴 · 서식 글)만."""

    model_config = ConfigDict(extra="forbid")

    title: ItemTitle
    summary: str = Field(default="", max_length=ITEM_SUMMARY_MAX)
    body: PostBody = []
    data: dict[str, Any] = {}
    seo: ContentSeo | None = None
    status: ItemStatus = "DRAFT"


class ContentTranslationRow(BaseModel):
    item_id: uuid.UUID
    title: str
    status: str
    translation: dict[str, Any] | None = None
    needs_update: bool
    changed: list[str] = []


class ContentTranslationDetail(BaseModel):
    locale: str
    label: str
    type_id: uuid.UUID
    fields: list[dict[str, Any]]
    original: dict[str, Any]
    translation: dict[str, Any] | None = None
    needs_update: bool
    changes: list[dict[str, Any]] = []


class ContentItemUpdate(BaseModel):
    """보낸 값만 바뀐다. data 는 보낸 칸만, 빈 값은 그 칸을 비운다."""

    model_config = ConfigDict(extra="forbid")

    title: ItemTitle | None = None
    summary: str | None = Field(default=None, max_length=ITEM_SUMMARY_MAX)
    body: PostBody | None = None
    data: dict[str, Any] | None = None
    thumbnail_url: str | None = Field(default=None, max_length=500)
    category_id: uuid.UUID | None = None
    tags: list[TagName] | None = Field(default=None, max_length=MAX_ITEM_TAGS)
    seo: ContentSeo | None = None
    status: ItemStatus | None = None


class ContentItemBulk(BaseModel):
    model_config = ConfigDict(extra="forbid")

    ids: list[uuid.UUID] = Field(min_length=1, max_length=200)
    action: Literal["publish", "draft", "trash", "restore"]


class ContentItemBulkResult(BaseModel):
    changed: int
    # 공개하려 했지만 필수 칸이 비어 그대로 둔 항목
    skipped: list[uuid.UUID] = []


class ContentItemClassify(BaseModel):
    """일괄 분류 (T-279, CM-01) — 카테고리 바꾸기 · 태그 더하기 · 빼기."""

    model_config = ConfigDict(extra="forbid")

    ids: list[uuid.UUID] = Field(min_length=1, max_length=200)
    # True 면 category_id 로 바꾼다 (None = 카테고리 없음)
    change_category: bool = False
    category_id: uuid.UUID | None = None
    add_tags: list[TagName] = Field(default=[], max_length=MAX_ITEM_TAGS)
    remove_tag_ids: list[uuid.UUID] = Field(default=[], max_length=MAX_ITEM_TAGS)


class ContentItemClassifyResult(BaseModel):
    changed: int
    # 카테고리가 다른 유형 것이거나 태그가 20개를 넘어 그대로 둔 항목
    skipped: list[uuid.UUID] = []


class CategoryAssignment(BaseModel):
    """AI 분류 제안 적용 한 줄 (T-281) — 있는 카테고리 id 또는 새 이름 · 위치."""

    model_config = ConfigDict(extra="forbid")

    item_id: uuid.UUID
    category_id: uuid.UUID | None = None
    new_name: CategoryName | None = None
    parent_id: uuid.UUID | None = None

    @model_validator(mode="after")
    def _one_target(self) -> "CategoryAssignment":
        if (self.category_id is None) == (self.new_name is None):
            raise ValueError("category_id 와 new_name 중 하나만 보내 주세요.")
        return self


class ContentCategoryApply(BaseModel):
    model_config = ConfigDict(extra="forbid")

    assignments: list[CategoryAssignment] = Field(min_length=1, max_length=100)


class ContentCategoryApplyResult(BaseModel):
    changed: int
    # 새로 만든 카테고리 이름 (같은 이름이 이미 있으면 그것을 씀)
    created: list[str] = []
    # 휴지통 · 다른 유형이라 건너뛴 콘텐츠
    skipped: list[uuid.UUID] = []


class ContentItemDraft(BaseModel):
    """편집 중인 내용 — 서버 자동저장 · 미리보기 (T-279, CM-02).

    저장 전이라 필수 칸은 보지 않는다. 칸 값은 저장할 때 다시 검사한다.
    """

    model_config = ConfigDict(extra="forbid")

    title: str = Field(default="", max_length=ITEM_TITLE_MAX)
    summary: str = Field(default="", max_length=ITEM_SUMMARY_MAX)
    body: PostBody = []
    data: dict[str, Any] = {}
    thumbnail_url: str | None = Field(default=None, max_length=500)
    category_id: uuid.UUID | None = None
    tags: list[TagName] = Field(default=[], max_length=MAX_ITEM_TAGS)
    seo: ContentSeo | None = None


class ContentItemPreview(ContentItemDraft):
    type_id: uuid.UUID
    # 저장한 콘텐츠면 그 자리에, 새 콘텐츠면 맨 앞에 보인다
    item_id: uuid.UUID | None = None


class ContentItemPreviewResponse(BaseModel):
    token: str
    page_key: str
    section_label: str | None = None


class ContentAutosaveResponse(BaseModel):
    version: int
    saved_at: datetime


class ContentPendingAutosave(BaseModel):
    """저장한 내용보다 새 자동저장 — 편집기를 열 때 불러올지 묻는다."""

    version: int
    saved_at: datetime
    author_email: str | None = None
    data: dict[str, Any]


class ContentItemVersionSummary(BaseModel):
    version: int
    source: str
    memo: str | None = None
    author_email: str | None = None
    created_at: datetime
    is_current: bool
    is_published: bool
    # 앞 버전과 달라진 곳 이름 (제목 · 본문 · 칸 이름 …)
    changed: list[str] = []


class ContentItemVersionList(BaseModel):
    versions: list[ContentItemVersionSummary]
    pending_autosave: ContentPendingAutosave | None = None


class ContentVersionDiff(BaseModel):
    key: str
    label: str
    before: str
    after: str


class ContentItemVersionDetail(BaseModel):
    version: int
    source: str
    created_at: datetime
    author_email: str | None = None
    # 이 버전 → 지금 내용 (before = 이 버전, after = 지금)
    diff: list[ContentVersionDiff]
    can_rollback: bool


class ContentItemOrderUpdate(BaseModel):
    type_id: uuid.UUID
    ids: list[uuid.UUID] = Field(min_length=1, max_length=1000)


# ── 카테고리 · 태그 (T-254, CM-05) ────────────────────────────────────────


class ContentCategoryResponse(BaseModel):
    id: uuid.UUID
    name: str
    parent_id: uuid.UUID | None
    display_order: int
    item_count: int = 0
    children: list["ContentCategoryResponse"] = []


class ContentCategoryCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: CategoryName
    parent_id: uuid.UUID | None = None


class ContentCategoryUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: CategoryName | None = None


class ContentCategoryTreeNode(BaseModel):
    id: uuid.UUID
    parent_id: uuid.UUID | None = None


class ContentCategoryTreeUpdate(BaseModel):
    """트리 전체 — 목록 순서가 순서, parent_id 로 2단계."""

    model_config = ConfigDict(extra="forbid")

    nodes: list[ContentCategoryTreeNode] = Field(max_length=500)


class ContentTagResponse(BaseModel):
    id: uuid.UUID
    name: str
    item_count: int = 0


class ContentTagInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: TagName


class ContentTagMerge(BaseModel):
    model_config = ConfigDict(extra="forbid")

    source_ids: list[uuid.UUID] = Field(min_length=1, max_length=100)
    target_id: uuid.UUID


# ── 콘텐츠 연결 섹션 (T-258) ──────────────────────────────────────────────


class ContentUsage(BaseModel):
    """이 유형 · 항목을 보여 주는 섹션."""

    section_id: uuid.UUID
    label: str
    page_key: str
    page_title: str
    is_active: bool


class PublicContentField(BaseModel):
    """게시판 공개 칸(PublicFieldValue)과 같은 모양 — 고르기 칸 값은 이름으로."""

    key: str
    label: str
    field_type: str
    value: Any


class PublicContentItem(BaseModel):
    id: uuid.UUID
    title: str
    summary: str
    thumbnail: str | None
    # FAQ 로 보여 줄 때만
    body: list[dict[str, Any]] | None = None
    fields: list[PublicContentField]
    published_at: datetime | None
    # 저장 전 미리보기에서만 true (T-261)
    is_draft: bool = False
    # 콘텐츠 미리보기에서 지금 고치는 항목 (T-279)
    is_preview: bool = False


# ── 공통 블록 (T-260, CM-04) ──────────────────────────────────────────────

BlockName = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=40)
]


class ContentBlockUsage(BaseModel):
    section_id: uuid.UUID
    label: str
    page_key: str
    is_active: bool


class ContentBlockSetting(BaseModel):
    field_key: str
    field_value: str | None = None
    value_type: str = "STRING"


class ContentBlockResponse(BaseModel):
    id: uuid.UUID
    name: str
    section_type: str
    type_label: str
    usage: list[ContentBlockUsage]
    # 블록 값 · 지금 버전 (T-280)
    settings: list[ContentBlockSetting] = []
    version: int = 1
    updated_at: datetime


class ContentBlockCreate(BaseModel):
    """섹션 값으로(section_id, 섹션은 참조형으로) 또는 종류를 골라 직접(T-280)."""

    model_config = ConfigDict(extra="forbid")

    section_id: uuid.UUID | None = None
    section_type: str | None = Field(default=None, max_length=50)
    variant: str | None = Field(default=None, max_length=50)
    name: BlockName

    @model_validator(mode="after")
    def _one_source(self) -> "ContentBlockCreate":
        if (self.section_id is None) == (self.section_type is None):
            raise ValueError("섹션이나 종류 중 하나를 골라 주세요.")
        return self


class ContentBlockKind(BaseModel):
    section_type: str
    variant: str | None = None
    label: str


class ContentBlockSettingsUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    settings: list[SectionSettingUpdate] = Field(min_length=1, max_length=200)


class ContentBlockPreviewRequest(BaseModel):
    """저장하지 않은 값으로 미리보기 — 비우면 저장한 값."""

    model_config = ConfigDict(extra="forbid")

    settings: list[SectionSettingUpdate] | None = Field(default=None, max_length=200)


class ContentBlockPreviewResponse(BaseModel):
    token: str


class ContentBlockVersionResponse(BaseModel):
    version: int
    name: str
    source: str
    memo: str | None = None
    author_email: str | None = None
    created_at: datetime
    is_current: bool
    # 앞 버전과 달라진 곳 — 'name' 또는 칸 키
    changed: list[str] = []
    settings: list[ContentBlockSetting] = []


class ContentBlockRename(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: BlockName


class ContentBlockAddSection(BaseModel):
    model_config = ConfigDict(extra="forbid")

    page_key: str = Field(default="home", min_length=1, max_length=200)
    # reference: 블록을 고치면 함께 바뀜 · copy: 값만 복사
    mode: Literal["reference", "copy"] = "reference"


class ContentBlockUnlink(BaseModel):
    model_config = ConfigDict(extra="forbid")

    section_id: uuid.UUID


# 앞에서 이름으로만 가리킨 모델 (T-278)
ContentFieldsImpactResponse.model_rebuild()
