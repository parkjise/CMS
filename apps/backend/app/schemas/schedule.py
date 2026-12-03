"""예약 발행 (T-288, CM-07 ③) — `/schedules`."""

import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class ScheduleCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    target_kind: Literal["content_item", "page"]
    target_key: str = Field(min_length=1, max_length=200)
    # 그 시간대의 날짜 · 시각 (예: 2026-12-05T09:00) — 시간대 표시가 있으면 그대로
    run_at: datetime
    timezone: str = Field(default="Asia/Seoul", max_length=50)


class ScheduleRow(BaseModel):
    id: uuid.UUID
    target_kind: str
    target_key: str
    target_label: str
    run_at: datetime
    # 고른 시간대로 본 시각 (YYYY-MM-DD HH:MM)
    run_at_local: str
    timezone: str
    timezone_label: str
    status: str
    status_label: str
    result: str | None = None
    created_by: str | None = None
    executed_at: datetime | None = None
    created_at: datetime


class ScheduleList(BaseModel):
    items: list[ScheduleRow]
    counts: dict[str, int]
    # 고를 수 있는 시간대 {IANA 이름: 화면 이름}
    timezones: dict[str, str] = {}
