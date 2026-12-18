import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel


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


class TemplateCssOverrideUpdate(BaseModel):
    css_overrides: dict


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
