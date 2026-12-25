"""데이터 연결 (T-282, 계획서 V3-18 · 원본 PM-05) — `/sections/{id}/data-source`."""

import uuid
from typing import Any

from pydantic import BaseModel, ConfigDict


class DataSlot(BaseModel):
    key: str
    label: str
    # text · image · link
    kind: str
    required: bool


class DataWidget(BaseModel):
    label: str
    # True 면 항목마다 한 줄(카드 · 질문), False 면 첫 항목 하나
    repeat: bool
    # 고를 수 있는 출력 방식 (T-296) — CARD · LIST · GALLERY, 비면 위젯 모양 그대로
    displays: list[str] = []
    # 반복 위젯 개수 상한 — 코드형 템플릿 블록은 블록마다 (T-309)
    max_limit: int = 24
    # [지금 내용으로 콘텐츠 만들고 연결] 을 보일지 —
    # 시작용 유형이 있는 한 항목 블록 (T-367)
    starter: bool = False
    slots: list[DataSlot]


class DataSourceField(BaseModel):
    key: str
    label: str
    # None 이면 위젯 자리에 넣을 수 없는 칸 — reason 에 까닭
    kind: str | None
    reason: str | None = None


class DataSourceCategory(BaseModel):
    id: uuid.UUID
    name: str


class DataSourceOption(BaseModel):
    # content_type · board
    kind: str
    id: uuid.UUID
    name: str
    is_active: bool
    fields: list[DataSourceField]
    categories: list[DataSourceCategory]
    sorts: list[str]
    # 처음 연결할 때 이름 · 기본 칸으로 추천한 매핑
    suggested_mapping: dict[str, str]


class DataSourceView(BaseModel):
    section_id: uuid.UUID
    section_type: str
    # 이 위젯이 데이터 연결을 쓸 수 있는지 — 못 쓰면 widget · sources 비움
    supported: bool
    widget: DataWidget | None = None
    data_source: dict[str, Any] | None = None
    sources: list[DataSourceOption] = []
    # 공통 블록(참조형)으로 이어진 섹션이면 그 블록 이름 (값은 블록에서)
    block_name: str | None = None
    # 원본이 지워짐 · 꺼짐 · 매핑 칸이 사라짐 · 빈 결과 (T-283) — 발행 전 검사와 같은 말
    problems: list["DataSourceProblem"] = []


class DataSourceProblem(BaseModel):
    # error · warning
    level: str
    code: str
    message: str
    field: str | None = None


class DataSourceUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    data_source: dict[str, Any]


class DataSourcePreviewResponse(BaseModel):
    # 원본을 읽을 수 있었는지 — 못 읽으면 홈페이지는 직접 입력 값을 보여 준다
    available: bool
    # 실제 결과 앞 3개 — {위젯 자리: 값}
    items: list[dict[str, str]]
    empty_text: str | None = None


class BoundItemField(BaseModel):
    # 위젯 자리 · 이름 · 원본 칸(title · summary · thumbnail · field:키)
    slot: str
    label: str
    field: str
    kind: str
    value: str
    # 스튜디오에서 바로 고칠 수 있는 칸인지 — 글자 칸만 (T-378d)
    editable: bool


class BoundItemView(BaseModel):
    """연결된 블록의 항목 하나가 어느 데이터인지 (T-378d, 스튜디오 기획 4장)."""

    source_kind: str
    source_id: uuid.UUID
    source_name: str
    item_id: uuid.UUID
    title: str
    # 콘텐츠: PUBLISHED · DRAFT, 게시판 글은 공개 글만 보인다
    status: str
    published_at: str
    # 콘텐츠이고 기본 언어 페이지일 때만 — 게시판 글 · 번역은 원본 화면에서
    editable: bool
    fields: list[BoundItemField]
