"""콘텐츠 성과 이벤트 · 일별 집계 (T-290, CM-09 ①)."""

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class ContentEvent(BaseModel):
    model_config = ConfigDict(extra="ignore")

    type: Literal["view", "click", "conversion"]
    # site — 게시판 · 공지처럼 페이지 표에 없는 화면, 사이트 전체 조회에만 (T-297)
    kind: Literal["page", "content_item", "site"]
    key: str = Field(min_length=1, max_length=200)


class ContentEvents(BaseModel):
    model_config = ConfigDict(extra="ignore")

    events: list[ContentEvent] = Field(min_length=1, max_length=20)
    # document.referrer — 분류 이름(naver · google …)만 남기고 버린다
    referrer: str = Field(default="", max_length=500)


class MetricDay(BaseModel):
    date: date
    views: int
    visitors: int
    clicks: int
    conversions: int
