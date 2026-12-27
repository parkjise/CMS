"""내 디자인 (T-389) 요청 · 응답"""

from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class SavedDesignCreate(BaseModel):
    section_id: UUID
    name: str = Field(min_length=1, max_length=40)


class SavedDesignRename(BaseModel):
    name: str = Field(min_length=1, max_length=40)


class SavedDesignInsert(BaseModel):
    page_key: str = Field(default="home", min_length=1, max_length=100)


class SavedDesignOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    section_type: str
    variant: str | None = None
    created_at: datetime


class SavedDesignList(BaseModel):
    designs: list[SavedDesignOut]
    limit: int


class SavedDesignInserted(BaseModel):
    section_id: UUID
