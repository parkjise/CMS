"""검토 요청 (T-287, CM-07 ②) — `/reviews`."""

import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field


class ReviewCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    target_kind: Literal["content_item", "page"]
    # 콘텐츠 id 또는 페이지 주소
    target_key: str = Field(min_length=1, max_length=200)
    memo: str | None = Field(default=None, max_length=500)


class ReviewComment(BaseModel):
    model_config = ConfigDict(extra="forbid")

    body: str = Field(max_length=2000)


class ReviewDecision(BaseModel):
    model_config = ConfigDict(extra="forbid")

    comment: str = Field(default="", max_length=2000)
    # 승인하고 바로 발행 (발행 권한이 있을 때)
    publish: bool = False


class ReviewRow(BaseModel):
    id: uuid.UUID
    target_kind: str
    target_key: str
    target_label: str
    status: str
    status_label: str
    memo: str | None = None
    requested_by: str | None = None
    decided_by: str | None = None
    decided_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class ReviewList(BaseModel):
    items: list[ReviewRow]
    counts: dict[str, int]


class ReviewEventItem(BaseModel):
    action: str
    body: str | None = None
    author: str | None = None
    created_at: datetime


class ReviewDetail(ReviewRow):
    events: list[ReviewEventItem]
    # 콘텐츠: {fields: [{label, before, after}]}, 페이지: {layout: diff_layouts}
    diff: dict[str, Any]
    can_approve: bool
    can_reject: bool
    can_publish: bool
    can_cancel: bool
