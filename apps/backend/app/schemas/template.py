import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.schemas.ai_assist import AssistUsage


class TemplateResponse(BaseModel):
    id: uuid.UUID
    template_type: str
    name: str
    description: str | None
    thumbnail_url: str | None
    css_variables: dict
    section_layouts: list
    is_active: bool
    min_plan: str
    # 코드형 템플릿 (기획서 11.7)
    code: str | None = None
    renderer: str = "theme"
    styling: str = "tailwind"
    version: str = "1.0.0"
    has_sample_content: bool = False

    model_config = {"from_attributes": True}


class TemplateListItem(TemplateResponse):
    """목록용: 현재 테넌트 플랜 기준 잠금 여부 포함."""

    locked: bool


class TemplateListResponse(BaseModel):
    templates: list[TemplateListItem]
    current_template_id: uuid.UUID | None
    # 지금 템플릿에 저장한 색 · 글꼴 — 꾸미기 창을 다시 열 때 이 값으로 (T-351)
    current_css_overrides: dict[str, str] = {}


class TemplateApplyRequest(BaseModel):
    template_id: uuid.UUID
    # keep(기본): 콘텐츠 유지 / replace_with_sample: 샘플로 교체
    # (기획서 11.8 — 관리자 화면에서 확인 모달 필수)
    content_mode: Literal["keep", "replace_with_sample"] = "keep"
    # 내가 정한 블록 디자인(글자 크기 · 색 · 여백)도 옮기기 — 기본은 새 디자인 (T-373)
    keep_style: bool = False


class TemplateCssOverrideUpdate(BaseModel):
    css_overrides: dict


class SampleBlock(BaseModel):
    """예시 내용이 남은 블록 하나 (T-372)"""

    section_id: uuid.UUID
    page_key: str
    page_title: str
    label: str
    sample_count: int


class SwitchDesignReset(BaseModel):
    """정한 디자인이 새 템플릿 디자인으로 바뀌는 블록 하나 (T-374)"""

    section_id: uuid.UUID
    page_key: str
    page_title: str
    label: str
    # 정한 칸 수 · 그중 잃는 칸 수
    total: int
    lost: int
    # not_kept(유지를 안 고름) · no_pair(이어 받을 블록 없음) · dropped(못 옮기는 칸)
    reason: str
    message: str


class TenantTemplateOverrideResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    template_id: uuid.UUID
    css_overrides: dict
    applied_at: datetime
    template: TemplateResponse | None = None
    # 적용하며 새로 추가한 섹션 수 — 관리자 안내용 (T-055-A)
    added_section_count: int = 0
    # 이전 템플릿에서 고친 글 · 이미지를 옮긴 블록 수 (T-327)
    carried_count: int = 0
    # 아직 예시 내용이 남은 블록 — 고칠 곳 안내 (T-372)
    sample_blocks: list[SampleBlock] = []
    # 정한 디자인이 새 템플릿 디자인으로 바뀐 블록 — 되돌리기 안내와 함께 (T-374)
    design_reset: list[SwitchDesignReset] = []

    model_config = {"from_attributes": True}


class TemplateSwitchImpact(BaseModel):
    """템플릿을 바꾸면 생기는 일 — 바꾸기 전 확인 창 (T-307, 기획서 11.12)"""

    # 지금 템플릿에서 쓰던 블록 중 보관되는 수 (연결 섹션 제외)
    archived_count: int
    # 그 템플릿을 쓰던 때 보관해 둔 블록 — 되살아나는 수 (샘플로 교체면 0)
    restored_count: int
    # 그 템플릿 처음 구성(샘플)으로 시작하는 페이지 수
    fresh_page_count: int
    # 내 콘텐츠 유지일 때 지금 템플릿에서 고친 글 · 이미지가 옮겨지는 블록 수 (T-327)
    carried_count: int = 0
    # 내 콘텐츠 유지일 때 지금 템플릿에서 고친 메뉴가 옮겨지는지 (T-329)
    menu_carried: bool = False


class SwitchDesignAi(BaseModel):
    """AI 배치 추천 (T-364) — 서버가 후보 · 사유 코드를 검사한 것만"""

    layout: str
    reason: str
    # 사유 코드에 맞춘 한국어 문구
    message: str = ""


class SwitchDesign(BaseModel):
    """고를 수 있는 공통 디자인 — 항목을 하나도 잃지 않는 것만 (T-362)"""

    candidates: list[str]
    # 규칙이 고른 기본값
    default: str
    # 지금 쓰는 디자인 (직접 골랐으면 그것)
    layout: str
    # 관리자가 직접 골라 잠근 블록 — AI 다시 추천에서 뺀다
    locked: bool = False
    # AI 가 추천해 쓰고 있는 디자인 — 직접 고르면 사라진다 (T-364)
    ai: SwitchDesignAi | None = None


class SwitchSectionDetail(BaseModel):
    """블록 하나 — 바꾸면 어떻게 되는지 (T-354)"""

    id: uuid.UUID
    label: str
    section_type: str
    # 고객이 고친 칸 수
    edited_count: int
    # 콘텐츠 관리 · 게시판에 연결한 블록
    bound: bool
    # kept · new_block · sample · common_planned · review
    result: str
    reason: str
    # 다른 디자인 (T-362) — 공통 블록으로 바뀌는 목록만
    design: SwitchDesign | None = None


class SwitchPageDetail(BaseModel):
    page_key: str
    title: str
    # kept · common_planned(같은 주소의 공통 페이지) · excluded(제외 후보) · review
    result: str
    reason: str
    sections: list[SwitchSectionDetail]


class SwitchNewPage(BaseModel):
    page_key: str
    title: str


class SwitchMenuDetail(BaseModel):
    label: str
    type: str
    target: str | None
    depth: int
    visible: bool
    # kept · dropped · new · changed(이름 · 위치 · 보이기가 바뀜, T-374)
    result: str
    reason: str


class SwitchPageFlag(BaseModel):
    """숨김 · 회원 전용 · 비밀번호 · 검색 제외 · 이동 · 미발행 초안"""

    page_key: str
    title: str
    # hidden · members · password · noindex · redirect · draft
    kind: str
    # redirect: 옛 주소, draft: changed · unpublished
    note: str
    # 새 템플릿에서도 그 페이지가 있는지
    kept: bool


class SwitchSummary(BaseModel):
    kept: int
    new_block: int
    sample: int
    common_planned: int
    review: int
    pages_kept: int
    pages_common: int
    # 예시 그대로라 빠지는 페이지 — 제외 후보 (T-359)
    pages_excluded: int = 0
    pages_new: int
    menu_kept: int
    menu_dropped: int
    menu_new: int
    # 적용을 막는 문제 수 (주소 충돌 · 공통 블록으로 못 바꾸는 블록)
    blocking: int
    # 이름 · 위치 · 보이기가 바뀌는 메뉴 (T-374)
    menu_changed: int = 0
    # 정한 디자인이 새 템플릿 디자인으로 바뀌는 블록 (T-374)
    design_reset: int = 0
    # 적용 뒤 예시 내용이 남는 블록 (T-374)
    samples_left: int = 0


class SwitchBlockedSection(BaseModel):
    """공통 블록으로 보여 줄 수 없어 적용을 막는 블록 (T-359)"""

    section_id: uuid.UUID
    page_key: str
    label: str
    section_type: str
    # 문제가 된 칸 이름 (동영상 칸 등) — 기능 블록이면 빈 목록
    fields: list[str]
    # values(재현할 수 없는 칸) · function(새 템플릿에 없는 기능)
    reason: str


class SwitchStyleDropped(BaseModel):
    """옮기지 못하는 디자인 칸 하나 (T-373)"""

    device: str
    key: str
    reason: str
    message: str


class SwitchStyleMove(BaseModel):
    """내가 정한 디자인 유지를 고르면 — 블록 하나의 옮길 칸 수 · 못 옮기는 칸 (T-373)"""

    section_id: uuid.UUID
    page_key: str
    page_title: str
    label: str
    kept_count: int
    dropped: list[SwitchStyleDropped] = []


class TemplateSwitchDetail(BaseModel):
    """템플릿 전환 영향 상세 — 저장 없이 계산 (T-354, '내 콘텐츠 유지' 기준)"""

    summary: SwitchSummary
    menu_saved: bool
    menu_carried: bool
    pages: list[SwitchPageDetail]
    new_pages: list[SwitchNewPage]
    menu: list[SwitchMenuDetail]
    flags: list[SwitchPageFlag]
    blocked: list[SwitchBlockedSection] = []
    # 예시 그대로라 빠지는 페이지 — 제외 후보 (T-359)
    excluded_pages: list[SwitchNewPage] = []
    # 고객이 정한 블록 디자인 — 유지를 고르면 옮길 것 · 못 옮기는 것 (T-373)
    styles: list[SwitchStyleMove] = []
    # 바꾸기 전에 보여 줄 것 — 디자인 초기화 · 남는 예시 (T-374, 적용 결과와 같은 계산)
    design_reset: list[SwitchDesignReset] = []
    samples_left: list[SampleBlock] = []


class TransitionPlanChanged(BaseModel):
    """마지막으로 다시 계산할 때 바뀐 것 — 다른 관리자가 고친 블록 · 페이지 · 메뉴"""

    sections: list[str] = []
    pages: list[str] = []
    menu: bool = False
    template: bool = False
    design: bool = False
    # 더는 고를 수 없게 돼 뺀 선택 — 블록 id · 페이지 (T-362)
    dropped: list[str] = []


class TransitionPlanResponse(BaseModel):
    """템플릿 전환안 (T-360) — 상태: DRAFT · STALE · APPLIED · EXPIRED"""

    id: uuid.UUID
    template_id: uuid.UUID
    from_template_id: uuid.UUID | None
    status: str
    version: int
    source_version: str
    design_version: str
    expires_at: datetime
    created_at: datetime
    updated_at: datetime
    preview_url: str
    detail: TemplateSwitchDetail
    manual_choices: dict
    validation: dict
    changed: TransitionPlanChanged
    # 적용한 시각 (T-363)
    applied_at: datetime | None = None
    # AI 배치 추천을 쓸 수 있는지 · 분석할 블록 수 · 남은 횟수 (T-364)
    ai: "TransitionAiInfo | None" = None
    # 적용 응답에만 — 아직 예시 내용이 남은 블록 (T-372)
    sample_blocks: list[SampleBlock] = []
    # 정한 디자인이 새 템플릿 디자인으로 바뀐 블록 (T-374)
    design_reset: list[SwitchDesignReset] = []


class TransitionPreviewResponse(BaseModel):
    """내 홈페이지로 미리보기 주소 (T-361) — 10분 동안 열린다"""

    token: str
    preview_url: str
    expires_in: int
    version: int


class TransitionPlanUpdate(BaseModel):
    """전환안에서 블록별 디자인 · 위치 · 새 메뉴 고르기 (T-362).

    보낸 것만 바뀐다. layouts 값이 null 이거나 기본 디자인이면 기본 배치로 복원,
    orders 는 그 페이지의 내 블록 id 전체를 새 순서로,
    add_pages 는 추가할 예시 페이지 전체.
    keep_style 은 내가 정한 블록 디자인도 옮기기 (T-373) — 미리보기 · 적용이 따른다.
    """

    version: int
    layouts: dict[str, str | None] | None = None
    orders: dict[str, list[str]] | None = None
    add_pages: list[str] | None = None
    keep_style: bool | None = None


class TemplateRollbackRequest(BaseModel):
    """되돌리기 사유 (T-365b) — 고르지 않아도 된다. 메모는 '기타'일 때 짧게"""

    reason: Literal["design", "content", "layout", "other"] | None = None
    note: str | None = Field(default=None, max_length=200)


class TransitionPlanApply(BaseModel):
    """검토한 전환안 적용 (T-363) — 검토한 버전 · 중복 방지 키"""

    version: int
    idempotency_key: str = Field(min_length=8, max_length=100)


class TransitionAiInfo(BaseModel):
    """AI 배치 추천 전 안내 (T-364) — 부르기 전에 분석 범위와 남은 횟수를 보여 준다"""

    # 사이트 AI 보조가 켜져 있는지
    available: bool
    # 다시 추천받을 수 있는 블록 수 (후보 둘 이상 · 직접 고르지 않음, 최대 20)
    eligible: int
    usage: AssistUsage


class TransitionRecommend(BaseModel):
    """AI 배치 추천 받기 (T-364) — 보고 있는 전환안 버전"""

    version: int


class TransitionRecommendResponse(BaseModel):
    """AI 배치 추천 결과 — 실패 · 한도 초과여도 전환안은 기본 배치로 쓸 수 있다.

    outcome: recommended · cached · none(분석할 블록 없음) · limit · failed
    """

    outcome: str
    message: str
    analyzed: int
    picked: int
    usage: AssistUsage
    plan: TransitionPlanResponse


TransitionPlanResponse.model_rebuild()
