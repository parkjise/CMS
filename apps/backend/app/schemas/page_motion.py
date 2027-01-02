"""페이지 전체 움직임 (T-415, 스튜디오 기획 16.5).

`pages.motion` (공개본) · `pages.motion_draft` (초안) =
{"smooth": 부드러운 스크롤, "smoothAmt": 세기 10~100%, "snap": 한 화면씩 넘기기,
 "progress": 위쪽 스크롤 진행 막대, "pcolor": 막대 색, "trans": 섹션 사이 넘어가기}.
꺼진 값 · 안 쓰는 값은 저장하지 않는다 — 빈 {} 는 움직임 없음.
AI 디자인 명령으로는 바꾸지 않는다 (2027-01-02 사용자 결정).
"""

import re
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

SMOOTH_AMT = (10, 100)
SMOOTH_DEFAULT = 50
PROGRESS_DEFAULT = "#2563eb"
_HEX = re.compile(r"^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$")
MotionTrans = Literal["none", "fade", "stack", "scale"]


class PageMotion(BaseModel):
    model_config = ConfigDict(extra="forbid")

    smooth: bool | None = None
    smoothAmt: int | None = Field(None, ge=SMOOTH_AMT[0], le=SMOOTH_AMT[1])
    snap: bool | None = None
    progress: bool | None = None
    pcolor: str | None = None
    trans: MotionTrans | None = None

    @field_validator("pcolor")
    @classmethod
    def _pcolor(cls, value: str | None) -> str | None:
        if value is not None and not _HEX.match(value):
            raise ValueError("막대 색은 #RRGGBB · #RRGGBBAA 여야 합니다.")
        return value

    def stored(self) -> dict:
        out: dict = {}
        if self.smooth:
            out["smooth"] = True
            out["smoothAmt"] = self.smoothAmt or SMOOTH_DEFAULT
        if self.snap:
            out["snap"] = True
        if self.progress:
            out["progress"] = True
            out["pcolor"] = self.pcolor or PROGRESS_DEFAULT
        if self.trans and self.trans != "none":
            out["trans"] = self.trans
        return out


class PageMotionUpdate(BaseModel):
    """PUT /pages/{id}/motion — 고친 값을 초안으로"""

    motion: PageMotion


class PageMotionView(BaseModel):
    """스튜디오가 그릴 값(초안 우선) · 공개본 · 초안 있음"""

    motion: dict
    published: dict
    has_draft: bool
