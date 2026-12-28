import uuid
from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.section_style import Place


class SectionSettingResponse(BaseModel):
    id: uuid.UUID
    field_key: str
    field_value: str | None
    value_type: str
    # 템플릿 샘플 값 그대로인지 (관리자 '샘플' 배지 — 기획서 11.8)
    is_sample: bool = False

    model_config = {"from_attributes": True}


class SectionResponse(BaseModel):
    id: uuid.UUID
    tenant_id: uuid.UUID
    section_type: str
    label: str
    display_order: int
    is_active: bool
    page_key: str = "home"
    # 공통 블록(참조형)이면 그 블록 (T-260)
    block_id: uuid.UUID | None = None
    settings: list[SectionSettingResponse] = []
    # 데이터 연결 결과로 채우는 칸 (T-310) — 관리자 섹션 폼에서 잠근다
    bound_keys: list[str] = []
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class SectionSettingUpdate(BaseModel):
    field_key: str
    field_value: str | None = None
    value_type: str = "STRING"


class SectionUpdate(BaseModel):
    label: str | None = Field(None, max_length=100)
    is_active: bool | None = None
    settings: list[SectionSettingUpdate] | None = None


class SectionPreviewRequest(BaseModel):
    """저장 전 미리보기 (T-206) — 저장과 같은 설정 목록."""

    settings: list[SectionSettingUpdate] = Field(..., max_length=100)


class SectionPreviewResponse(BaseModel):
    token: str
    # 섹션이 있는 페이지 — 홈페이지 미리보기가 그 페이지를 연다
    page_key: str
    expires_in: int


class SectionCreate(BaseModel):
    """섹션 추가 (T-037-A) — 종류는 GET /sections/limits 의 addable_types 중 하나"""

    section_type: str = Field(..., min_length=1, max_length=50)
    label: str | None = Field(None, max_length=100)
    # 넣을 페이지 (T-241) — 기본 홈, 직접 만든 페이지 주소
    page_key: str = Field("home", min_length=1, max_length=200)
    # 코드형 사진+글 배치 (layout) — GET /sections/limits 의 addable_types 그대로
    variant: str | None = Field(None, max_length=50)


class PlacedCreate(BaseModel):
    """섹션 위에 요소 얹기 (T-384b) — 배치 + 처음 자리 (style.place 와 같은 모양)"""

    layout: str = Field(..., min_length=1, max_length=50)
    place: Place


class AddableSectionType(BaseModel):
    section_type: str
    label: str
    # 코드형 사진+글 배치 이름 (T-241) — 추가할 때 그대로 보낸다
    variant: str | None = None


class SectionLimitsResponse(BaseModel):
    """요금제 섹션 수 한도 — 관리자 화면은 요금제를 직접 판단하지 않는다"""

    plan_type: str
    count: int
    limit: int | None
    can_add: bool
    can_delete: bool
    reason: str | None
    addable_types: list[AddableSectionType]
    # 지울 수 있는 종류 — null 이면 모두. 코드형 기본 페이지는 상단 제목 띠 ·
    # 게시판 · 예약 빼고 (T-307)
    deletable_types: list[str] | None = None
    # [기본 구성으로 되돌리기] 를 쓸 수 있는 페이지 — 코드형 기본 페이지 (T-307)
    can_reset: bool = False


class SectionResetRequest(BaseModel):
    """[기본 구성으로 되돌리기] (T-307) — 코드형 템플릿 기본 페이지"""

    page_key: str = Field("home", min_length=1, max_length=200)


class SectionOrderItem(BaseModel):
    id: uuid.UUID
    display_order: int


class SectionOrderUpdate(BaseModel):
    sections: list[SectionOrderItem]


class BatchSaveChange(BaseModel):
    field: str
    value: str


class BatchSaveSection(BaseModel):
    section_id: uuid.UUID
    changes: list[BatchSaveChange]


class BatchSaveRequest(BaseModel):
    sections: list[BatchSaveSection]


class ReviewConfirm(BaseModel):
    """[확인했어요] (T-396) — field_key 가 없으면 블록의 확인 필요 전부를 푼다."""

    field_key: str | None = Field(None, min_length=1, max_length=100)
