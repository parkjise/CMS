"""템플릿을 바꿀 때 고객이 정한 블록 디자인을 옮긴다 (T-373, QA P1-02 · 기획서 11.12).

전환하면 새 템플릿 블록 · 공통 블록 사본에는 글 · 이미지만 옮겨져 `sections.style`
(PC · 태블릿 · 휴대폰 여백 · 배경 · 글자 크기 · 굵기 · 색 …)이 비었다.

- 기본은 새 템플릿 디자인 — 관리자가 '내가 정한 디자인 유지'를 고르면 짝지은 새 블록에
  맞는 칸만 옮긴다. 못 옮기는 칸은 이유와 함께 전환 확인 창에 미리 보여 준다
- 미리보기와 적용이 같은 함수(`plan_moves`)를 써서 목록과 결과가 같다
- 원본 블록은 style 째 보관된다 — 되돌리면 유지를 골랐든 아니든 원래 디자인으로
- 값은 홈페이지 CSS 로 그대로 들어가므로 옮기기 전에 `SectionStyle` 검사를 다시 거친다
"""

from collections.abc import Mapping
from dataclasses import dataclass, field
from typing import Any
from uuid import UUID

from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.section import Section
from app.schemas.section_style import ANIM_ALL, SectionStyle

DEVICES = ("pc", "tablet", "mobile")
# 휴대폰은 태블릿 → PC, 태블릿은 PC 값을 따른다 (홈페이지 미디어 쿼리 순서)
FALLBACK = {
    "pc": ("pc",),
    "tablet": ("tablet", "pc"),
    "mobile": ("mobile", "tablet", "pc"),
}

# 같은 종류 블록끼리만 — 목록 · 카드 · 사진 배치는 블록 모양에 따라 닿는 곳이 다르다
SAME_TYPE_KEYS = frozenset(
    {
        "columns",
        "limit",
        "gap",
        "cardBorder",
        "cardShadow",
        "cardRadius",
        "gapY",
        "cardPad",
        "cardBg",
        "listMode",
        "slideHeight",
        "mediaPosition",
        "mediaRatio",
    }
)
# 코드형 템플릿이 그리지 않는 칸 — 관리자 디자인 탭도 코드형에선 숨긴다 (styleSchema.ts)
CODE_EXCLUDED_KEYS = frozenset({"accent", "faqSingle", "faqFirstOpen"})
TEXT_COLOR = "textColor"
BACKGROUND_KEYS = ("bgColor", "bgImage")

REASON_SHAPE = "shape"
REASON_CODE = "code"
REASON_CONTRAST = "contrast"
REASON_INVALID = "invalid"
# 글자 스타일 (T-378b) — 칸 경로가 템플릿마다 달라 옮기지 않는다
REASON_TEXT = "text"
# 옮긴 거리 (T-384a) — 칸 자리가 템플릿마다 달라 옮기지 않고 새 템플릿 원래 자리로
REASON_MOVE = "move"
# 블록 모양 (T-387) — 모양은 템플릿마다 달라 새 템플릿 기본 모양으로
REASON_LOOK = "look"
# 요소 링크 (T-417) — 칸 이름이 템플릿마다 달라 새 템플릿에서는 다시 정한다
REASON_LINK = "link"
# 자동 간격 묶음 (T-408b) — 칸 이름 · 자리가 템플릿마다 달라 옮긴 거리처럼 풀린다
REASON_GROUP = "groups"
# 글 · 사진 애니메이션 — 칸 이름이 같은 같은 종류 블록끼리만 (T-409)
REASON_ANIM = "anim"
# 마우스 올렸을 때 모양 — 애니메이션 칸과 같은 규칙 (T-410)
REASON_HOVER = "hover"
# 카드 묶음 · 카드 하나 (T-411) — 같은 종류 블록이면 옮긴다
REASON_CARDS = "cards"
REASON_SLIDESHOW = "slideshow"
# 스크롤 장면 (T-415) — 블록 전체 값이라 옮긴다. 가로로 흘러가기만 같은 종류 블록끼리
REASON_SCENE = "scene"
REASON_MESSAGES = {
    REASON_SHAPE: "블록 모양이 달라 옮기지 않아요",
    REASON_CODE: "새 템플릿이 쓰지 않는 칸이에요",
    REASON_CONTRAST: "배경이 바뀌어 글자가 안 보일 수 있어요",
    REASON_INVALID: "저장 형식이 맞지 않아 옮기지 않아요",
    REASON_TEXT: (
        "글자마다 정한 글꼴 · 크기 · 색은 새 템플릿 글 칸과 달라 옮기지 않아요"
    ),
    REASON_MOVE: "옮긴 글 · 버튼은 새 템플릿의 원래 자리에 놓여요",
    REASON_LOOK: "고른 블록 모양은 새 템플릿의 기본 모양으로 바뀌어요",
    REASON_LINK: "글 · 사진에 단 링크는 새 템플릿에서 다시 달아요",
    REASON_GROUP: "자동 간격 묶음은 새 템플릿에서 풀려요",
    REASON_ANIM: "글 · 사진 애니메이션은 블록 모양이 달라 옮기지 않아요",
    REASON_HOVER: "마우스 올렸을 때 모양은 블록 모양이 달라 옮기지 않아요",
    REASON_CARDS: "카드 묶음 · 카드 디자인은 블록 모양이 달라 옮기지 않아요",
    REASON_SLIDESHOW: "슬라이드 설정은 블록 모양이 달라 옮기지 않아요",
    REASON_SCENE: "가로로 흘러가기 장면은 블록 모양이 달라 옮기지 않아요",
}


@dataclass
class StyleMove:
    """새 블록 하나에 옮길 디자인과 못 옮기는 칸"""

    target_id: UUID
    source_id: UUID
    style: dict[str, dict[str, Any]] = field(default_factory=dict)
    dropped: list[dict[str, str]] = field(default_factory=list)

    @property
    def kept_count(self) -> int:
        return sum(len(values) for values in self.style.values())


def _has_background(style: dict[str, dict[str, Any]], device: str) -> bool:
    """이 기기에서 보이는 배경을 고객이 정했나 — 휴대폰은 태블릿 · PC 값도"""
    return any(
        (style.get(d) or {}).get(key)
        for d in FALLBACK[device]
        for key in BACKGROUND_KEYS
    )


def _dropped(device: str, key: str, reason: str) -> dict[str, str]:
    return {
        "device": device,
        "key": key,
        "reason": reason,
        "message": REASON_MESSAGES[reason],
    }


def compute(
    source_style: dict[str, Any] | None,
    source_type: str,
    target_type: str,
    code_renderer: bool = True,
) -> tuple[dict[str, dict[str, Any]], list[dict[str, str]]]:
    """원본 블록 디자인 → (옮길 디자인, 못 옮기는 칸 목록)"""
    if not isinstance(source_style, dict) or not source_style:
        return {}, []
    try:
        clean = SectionStyle.model_validate(source_style).stored()
    except ValidationError:
        # 예전 형식 · 손상된 값 — 하나도 옮기지 않고 알린다
        invalid = [
            _dropped(device, str(key), REASON_INVALID)
            for device in DEVICES
            if isinstance(source_style.get(device), dict)
            for key in source_style[device]
        ]
        return {}, invalid
    out: dict[str, dict[str, Any]] = {}
    dropped: list[dict[str, str]] = []
    for device in DEVICES:
        values = clean.get(device) or {}
        kept: dict[str, Any] = {}
        for key, value in values.items():
            if code_renderer and key in CODE_EXCLUDED_KEYS:
                dropped.append(_dropped(device, key, REASON_CODE))
            elif key in SAME_TYPE_KEYS and source_type != target_type:
                dropped.append(_dropped(device, key, REASON_SHAPE))
            elif key == TEXT_COLOR and not _has_background(clean, device):
                dropped.append(_dropped(device, key, REASON_CONTRAST))
            else:
                kept[key] = value
        if kept:
            out[device] = kept
    for path in clean.get("text") or {}:
        dropped.append(_dropped("text", path, REASON_TEXT))
    for path in clean.get("move") or {}:
        dropped.append(_dropped("move", path, REASON_MOVE))
    for path in clean.get("link") or {}:
        dropped.append(_dropped("link", path, REASON_LINK))
    for group in clean.get("groups") or []:
        dropped.append(_dropped("groups", group["id"], REASON_GROUP))
    if clean.get("look"):
        dropped.append(_dropped("look", clean["look"], REASON_LOOK))
    # 애니메이션은 같은 블록이면 옮긴다 (스튜디오 기획 16.9) — 블록 전체("*")는 늘,
    # 글 · 사진 칸은 같은 종류 블록일 때만 (칸 이름이 블록 종류마다 같다)
    anim: dict[str, Any] = {}
    for path, value in (clean.get("anim") or {}).items():
        if path == ANIM_ALL or source_type == target_type:
            anim[path] = value
        else:
            dropped.append(_dropped("anim", path, REASON_ANIM))
    if anim:
        out["anim"] = anim
    hover: dict[str, Any] = {}
    for path, value in (clean.get("hover") or {}).items():
        if source_type == target_type:
            hover[path] = value
        else:
            dropped.append(_dropped("hover", path, REASON_HOVER))
    if hover:
        out["hover"] = hover
    for part, reason in (
        ("cards", REASON_CARDS),
        ("card", REASON_CARDS),
        ("slideshow", REASON_SLIDESHOW),
    ):
        if not clean.get(part):
            continue
        if source_type == target_type:
            out[part] = clean[part]
        else:
            dropped.append(_dropped(part, part, reason))
    scene = clean.get("scene")
    if isinstance(scene, dict) and scene.get("kind"):
        # 가로로 흘러가기는 나란히 놓인 목록이 있어야 해 같은 종류 블록끼리만
        if scene["kind"] != "horizontal" or source_type == target_type:
            out["scene"] = scene
        else:
            dropped.append(_dropped("scene", "scene", REASON_SCENE))
    return out, dropped


async def plan_moves(
    db: AsyncSession,
    tenant_id: UUID,
    pairs: dict[UUID, UUID],
    code_renderer: bool = True,
) -> list[StyleMove]:
    """{새 블록 id: 원본 블록 id} → 디자인이 있는 원본만 옮길 계획"""
    if not pairs:
        return []
    ids = set(pairs) | set(pairs.values())
    sections = {
        s.id: s
        for s in (
            await db.execute(
                select(Section).where(
                    Section.tenant_id == tenant_id, Section.id.in_(list(ids))
                )
            )
        ).scalars()
    }
    moves: list[StyleMove] = []
    for target_id, source_id in pairs.items():
        target = sections.get(target_id)
        source = sections.get(source_id)
        if target is None or source is None or not source.style:
            continue
        style, dropped = compute(
            source.style, source.section_type, target.section_type, code_renderer
        )
        if style or dropped:
            moves.append(
                StyleMove(
                    target_id=target_id,
                    source_id=source_id,
                    style=style,
                    dropped=dropped,
                )
            )
    return moves


async def apply_moves(db: AsyncSession, tenant_id: UUID, moves: list[StyleMove]) -> int:
    """새 블록에 디자인을 넣는다 — 넣은 블록 수. commit 은 부른 쪽에서.

    새 블록은 이번 전환에서 만든 것이라 되돌리면 블록째 정리된다 (원본은 보관)
    """
    targets = [m for m in moves if m.style]
    if not targets:
        return 0
    sections = {
        s.id: s
        for s in (
            await db.execute(
                select(Section).where(
                    Section.tenant_id == tenant_id,
                    Section.id.in_([m.target_id for m in targets]),
                )
            )
        ).scalars()
    }
    count = 0
    for move in targets:
        section = sections.get(move.target_id)
        if section is None:
            continue
        # 새 템플릿 예시에 디자인이 있으면 그 위에 고객 값을 덮는다
        merged = {
            device: {**((section.style or {}).get(device) or {}), **values}
            for device, values in move.style.items()
        }
        section.style = {**(section.style or {}), **merged}
        count += 1
    await db.flush()
    return count


async def clear_moves(db: AsyncSession, tenant_id: UUID, ids: list[UUID]) -> int:
    """되살린 블록의 옮긴 거리 · 자동 간격 묶음 · 고른 모양을 지운다
    (T-384a · T-387 · T-408b) — 예전 템플릿으로
    돌아가도 원래 자리 · 기본 모양.

    다른 템플릿을 쓰는 동안 그 칸 자리와 맞춰 볼 수 없었으니 겹침 · 넘침을 피한다
    (2026-12-26 사용자 결정). commit 은 부른 쪽에서. 지운 블록 수
    """
    if not ids:
        return 0
    rows = (
        await db.execute(
            select(Section).where(Section.tenant_id == tenant_id, Section.id.in_(ids))
        )
    ).scalars()
    count = 0
    for section in rows:
        style = section.style or {}
        if "move" in style or "look" in style or "groups" in style:
            section.style = {
                k: v for k, v in style.items() if k not in ("move", "look", "groups")
            }
            count += 1
    await db.flush()
    return count


# 바꾸면 고객이 정한 디자인이 새 템플릿 디자인으로 바뀌는 블록 (T-374, QA P2-01)
RESET_NOT_KEPT = "not_kept"
RESET_NO_PAIR = "no_pair"
RESET_DROPPED = "dropped"
RESET_MESSAGES = {
    RESET_NOT_KEPT: "새 템플릿 디자인으로 바뀌어요",
    RESET_NO_PAIR: "새 템플릿에 이어 받을 블록이 없어 디자인도 보관돼요",
    RESET_DROPPED: "옮기지 못하는 칸은 새 템플릿 디자인으로 바뀌어요",
}


def value_count(style: dict[str, Any] | None) -> int:
    """기기별로 정한 칸 수"""
    if not isinstance(style, dict):
        return 0
    return (
        sum(
            len(values)
            for device in DEVICES
            if isinstance(values := style.get(device), dict)
        )
        + sum(
            len(values)
            for part in (
                "text",
                "move",
                "link",
                "anim",
                "hover",
                "cards",
                "card",
                "slideshow",
            )
            if isinstance(values := style.get(part), dict)
        )
        + (1 if style.get("look") else 0)
        + (1 if style.get("scene") else 0)
        + (len(groups) if isinstance(groups := style.get("groups"), list) else 0)
    )


def design_resets(
    styles: Mapping[UUID, dict[str, Any] | None],
    archived: set[UUID],
    moves: list[StyleMove],
    keep_style: bool,
) -> list[dict[str, Any]]:
    """정한 디자인을 잃는 원본 블록 — [{section_id, total, lost, reason, message}].

    styles: 바꾸기 전 블록 디자인. 보관되지 않고 남는 블록은 디자인도 그대로다.
    적용 결과 안내와 바꾸기 전 안내가 같은 함수를 쓴다.
    """
    kept_by_source: dict[UUID, int] = {}
    for move in moves:
        kept_by_source[move.source_id] = max(
            kept_by_source.get(move.source_id, 0), move.kept_count
        )
    rows: list[dict[str, Any]] = []
    for section_id, style in styles.items():
        total = value_count(style)
        if not total or section_id not in archived:
            continue
        if section_id not in kept_by_source:
            # 이어 받을 새 블록이 없는 원본 — 블록째 보관된다
            lost = total
            reason = RESET_NO_PAIR
        elif keep_style:
            lost = total - kept_by_source[section_id]
            reason = RESET_DROPPED
        else:
            lost = total
            reason = RESET_NOT_KEPT
        if lost <= 0:
            continue
        rows.append(
            {
                "section_id": section_id,
                "total": total,
                "lost": lost,
                "reason": reason,
                "message": RESET_MESSAGES[reason],
            }
        )
    return rows
