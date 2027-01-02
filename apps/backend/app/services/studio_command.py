"""스튜디오 명령 검사 (T-391, 스튜디오 기획 14.2).

AI 가 돌려준 명령 목록을 사람이 스튜디오 버튼을 누를 때와 같은 규칙으로 하나씩
검사한다. 여기서는 **저장하지 않는다** — 통과한 명령은 스튜디오가 지금 저장 길
(글 묶음 저장 · 디자인 · 모양 · 순서 · 숨기기)로 넣고, 그 길이 한 번 더 검사한다.

- 블록은 요청마다 붙인 별명(b1 …)으로만 가리킨다. 이 페이지 블록이 아니면 거절
- 늦게 온 답: 요청을 만들 때 본 시각 뒤에 고친 블록이면 그 명령은 거절
- AI 가 하지 않는 일(공개 · 결제 · 도메인 · 템플릿 바꾸기 · 페이지 지우기 · 게시글 ·
  문의 · 예약 · 코드 넣기)은 이유와 함께 거절
- 같은 블록에 명령이 여럿이면 앞 명령을 적용한 값 위에서 검사한다
"""

from dataclasses import dataclass, field
from typing import Any
from uuid import UUID

from pydantic import TypeAdapter, ValidationError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.page import Page
from app.models.section import Section
from app.schemas.section import SectionSettingUpdate
from app.schemas.section_style import SectionStyle
from app.schemas.studio_command import (
    AliasTarget,
    CommandResult,
    InsertBlock,
    LinkBoard,
    MoveBlock,
    SetChromeLook,
    SetFields,
    SetLook,
    SetStyle,
    SetVisible,
    StudioCommand,
)
from app.services import (
    board_latest,
    code_layout,
    content_section,
    edit,
    saved_design,
    section_look,
    section_manage,
)
from app.services import feature as feature_service
from app.services.section_manage import SectionLimits

RICH_TEXT = "RICH_TEXT"
LIST_VALUE_TYPE = "JSON"
GALLERY_FIELD = "gallery_items"
# 디자인 바꾸기로 바꾸지 않는 값 — 모양은 모양 바꾸기, 자리는 사람이 끌어서,
# 링크는 사람이 고른다 (T-417)
STYLE_LOCKED = frozenset(
    {
        "look",
        "move",
        "groups",
        "place",
        "link",
        "anim",
        "hover",
        "cards",
        "card",
        "slideshow",
        "scene",
    }
)
# 기기 값 중 AI 가 바꾸지 않는 것 — 슬라이드 높이 (T-412)
DEVICE_LOCKED = frozenset({"slideHeight"})

# AI 가 하지 않는 일 (기획 14.2) — 명령 이름 → 화면에 보일 이름
FORBIDDEN: dict[str, str] = {
    "publish": "공개",
    "unpublish": "공개 취소",
    "payment": "결제",
    "change_plan": "요금제 바꾸기",
    "domain": "도메인 설정",
    "change_template": "템플릿 바꾸기",
    "delete_page": "페이지 지우기",
    "delete_block": "블록 지우기",
    "write_post": "게시글 쓰기",
    "write_inquiry": "문의 쓰기",
    "write_reservation": "예약 쓰기",
    "insert_code": "코드 넣기",
}

MSG_FORBIDDEN = "{label}은(는) AI 가 하지 않아요. 직접 해 주세요."
MSG_UNKNOWN_OP = "스튜디오에서 할 수 없는 일이에요."
MSG_BAD_FORMAT = "명령 형식이 올바르지 않아요."
MSG_NO_BLOCK = "이 페이지에서 블록을 찾을 수 없어요."
MSG_STALE = "블록이 그 사이 바뀌었어요. 다시 요청해 주세요."
MSG_NO_FIELD = "이 블록에 없는 칸이에요: {key}"
MSG_STYLE_LOCKED = (
    "모양 · 옮긴 자리 · 얹은 자리 · 링크 · 애니메이션 · 마우스 올렸을 때 모양 · "
    "카드 묶음 효과 · 카드 하나 디자인 · 슬라이드 설정은 디자인 바꾸기로 바꾸지 않아요."
)
MSG_STYLE = "디자인 값이 올바르지 않아요."
MSG_NESTED = "위쪽 블록끼리만 순서를 바꿀 수 있어요."
MSG_SAME = "블록을 자기 뒤로 옮길 수 없어요."
MSG_NOT_LATEST = "게시판은 최근 글 블록에만 연결해요."
MSG_INSERT_ONE = "넣을 블록 종류나 내 디자인 중 하나만 골라 주세요."
MSG_KIND = "이 템플릿에서 쓸 수 없는 섹션 종류입니다."
MSG_GALLERY_OFF = "갤러리 기능이 꺼져 있어요."
MSG_PAGE = "페이지를 찾을 수 없어요."

_ADAPTER: TypeAdapter[Any] = TypeAdapter(StudioCommand)
_KNOWN_OPS = frozenset(
    {
        "set_fields",
        "set_style",
        "set_look",
        "set_chrome_look",
        "insert_block",
        "move_block",
        "set_visible",
        "link_board",
    }
)


class PageMissing(LookupError):
    pass


class _Reject(Exception):
    def __init__(self, reason: str) -> None:
        super().__init__(reason)
        self.reason = reason


@dataclass
class _Ctx:
    db: AsyncSession
    tenant_id: UUID
    page: Page
    sections: dict[UUID, Section]
    aliases: dict[str, AliasTarget]
    code: str | None
    limits: SectionLimits | None = None
    added: int = 0
    # 앞 명령을 적용한 값 — 같은 블록의 다음 명령은 이 위에서
    styles: dict[UUID, dict[str, Any]] = field(default_factory=dict)


def make_aliases(sections: list[Section]) -> dict[str, AliasTarget]:
    """화면 순서대로 b1, b2 … — AI 에는 이 별명만 보낸다 (T-392 가 쓴다)"""
    return {
        f"b{i}": AliasTarget(id=s.id, updated_at=s.updated_at)
        for i, s in enumerate(sections, start=1)
    }


async def load_page(db: AsyncSession, tenant_id: UUID, page_id: UUID) -> Page:
    page = (
        await db.execute(
            select(Page).where(
                Page.id == page_id,
                Page.tenant_id == tenant_id,
                Page.deleted_at.is_(None),
            )
        )
    ).scalar_one_or_none()
    if page is None:
        raise PageMissing(MSG_PAGE)
    return page


async def page_sections(db: AsyncSession, tenant_id: UUID, page: Page) -> list[Section]:
    return list(
        (
            await db.execute(
                select(Section)
                .where(
                    Section.tenant_id == tenant_id,
                    Section.page_key == page.page_key,
                    Section.deleted_at.is_(None),
                )
                .order_by(Section.display_order, Section.created_at)
                .options(selectinload(Section.settings))
            )
        )
        .scalars()
        .all()
    )


def _block(ctx: _Ctx, alias: str) -> Section:
    target = ctx.aliases.get(alias)
    section = ctx.sections.get(target.id) if target else None
    if target is None or section is None:
        raise _Reject(MSG_NO_BLOCK)
    if (
        target.updated_at is not None
        and section.updated_at is not None
        and section.updated_at > target.updated_at
    ):
        raise _Reject(MSG_STALE)
    return section


def _top(ctx: _Ctx, alias: str | None) -> Section | None:
    if alias is None:
        return None
    section = _block(ctx, alias)
    if section.parent_section_id is not None:
        raise _Reject(MSG_NESTED)
    return section


def _merge(current: dict[str, Any], patch: dict[str, Any]) -> dict[str, Any]:
    """기기 · 글자 칸마다 합친다 — null 은 그 값을 지운다(기본값으로)"""
    out = dict(current)
    for key, value in patch.items():
        if value is None:
            out.pop(key, None)
        elif isinstance(value, dict) and isinstance(out.get(key), dict):
            out[key] = _merge(out[key], value)
        else:
            out[key] = value
    return out


async def _latest_values(
    ctx: _Ctx, section_type: str, board: str, count: int | None
) -> dict[str, str]:
    """최근 글 블록의 게시판 · 글 수 — 섹션 저장과 같은 검사 (T-185)"""
    rows = [
        SectionSettingUpdate(
            field_key=board_latest.LATEST_BOARD_FIELD, field_value=board
        )
    ]
    if count is not None:
        rows.append(
            SectionSettingUpdate(
                field_key=board_latest.POST_COUNT_FIELD, field_value=str(count)
            )
        )
    await board_latest.validate_settings(
        ctx.db, ctx.tenant_id, rows, section_type=section_type
    )
    return {r.field_key: r.field_value or "" for r in rows}


async def _set_fields(ctx: _Ctx, cmd: SetFields, section: Section) -> Any:
    settings = {s.field_key: s for s in section.settings}
    after: dict[str, dict[str, str]] = {}
    updates: list[SectionSettingUpdate] = []
    for key, given in cmd.values.items():
        current = settings.get(key)
        if current is None:
            raise _Reject(MSG_NO_FIELD.format(key=key))
        rich = given.format == "rich"
        is_list = current.value_type == LIST_VALUE_TYPE and key != GALLERY_FIELD
        value = edit.validate_field(
            key, given.value, rich, is_list, current.field_value
        )
        after[key] = {"value": value or "", "format": given.format}
        updates.append(
            SectionSettingUpdate(
                field_key=key,
                field_value=value,
                value_type=RICH_TEXT if rich else current.value_type,
            )
        )
    current_values = {s.field_key: s.field_value for s in section.settings}
    if section.section_type in board_latest.LATEST_SECTION_TYPES:
        await board_latest.validate_settings(
            ctx.db,
            ctx.tenant_id,
            updates,
            section_type=section.section_type,
            current=current_values,
        )
    if section.section_type == content_section.CONTENT_LIST:
        await content_section.validate_settings(
            ctx.db, ctx.tenant_id, updates, current=current_values
        )
    return after


def _set_style(ctx: _Ctx, cmd: SetStyle, section: Section) -> Any:
    if STYLE_LOCKED & cmd.style.keys() or any(
        isinstance(v, dict) and DEVICE_LOCKED & v.keys() for v in cmd.style.values()
    ):
        raise _Reject(MSG_STYLE_LOCKED)
    base = ctx.styles.get(section.id, dict(section.style or {}))
    try:
        stored = SectionStyle.model_validate(_merge(base, cmd.style)).stored()
    except ValidationError as exc:
        raise _Reject(MSG_STYLE) from exc
    ctx.styles[section.id] = stored
    return stored


async def _insert(ctx: _Ctx, cmd: InsertBlock) -> Any:
    if (cmd.section_type is None) == (cmd.saved_design is None):
        raise _Reject(MSG_INSERT_ONE)
    section_type, variant = cmd.section_type, cmd.variant
    if cmd.saved_design is not None:
        try:
            design = await saved_design.check_insert(
                ctx.db, ctx.tenant_id, cmd.saved_design
            )
        except saved_design.SavedDesignNotFound as exc:
            raise _Reject(str(exc)) from exc
        section_type, variant = design.section_type, design.variant
    if section_type is None:
        raise _Reject(MSG_INSERT_ONE)
    if ctx.limits is None:
        try:
            ctx.limits = await section_manage.get_limits(
                ctx.db, ctx.tenant_id, ctx.page.page_key
            )
        except section_manage.PageNotFoundError as exc:
            raise _Reject(MSG_PAGE) from exc
    limits = ctx.limits
    if not limits.can_add:
        raise _Reject(limits.reason or "PLAN_LIMIT_EXCEEDED")
    if limits.limit is not None and limits.count + ctx.added >= limits.limit:
        raise _Reject(
            f"현재 요금제는 섹션을 {limits.limit}개까지 쓸 수 있습니다. "
            "섹션을 지우거나 PREMIUM 으로 올리면 더 추가할 수 있어요."
        )
    if not any(
        t["section_type"] == section_type and t.get("variant") == variant
        for t in limits.addable_types
    ):
        raise _Reject(MSG_KIND)
    if section_type == "GALLERY" and not await feature_service.is_enabled(
        ctx.db, ctx.tenant_id, "GALLERY_SECTION"
    ):
        raise _Reject(MSG_GALLERY_OFF)
    after = _top(ctx, cmd.after)
    settings: dict[str, str] = {}
    if cmd.board is not None:
        if section_type not in board_latest.LATEST_SECTION_TYPES:
            raise _Reject(MSG_NOT_LATEST)
        settings = await _latest_values(ctx, section_type, cmd.board, cmd.count)
    ctx.added += 1
    return {
        "section_type": section_type,
        "variant": variant,
        "saved_design": str(cmd.saved_design) if cmd.saved_design else None,
        "after_section_id": str(after.id) if after else None,
        "settings": settings,
    }


async def _check_one(ctx: _Ctx, cmd: Any) -> tuple[Section | None, Any]:
    if isinstance(cmd, SetChromeLook):
        section_look.find_chrome_look(ctx.code, cmd.part, cmd.look)
        return None, {"part": cmd.part, "look": cmd.look}
    if isinstance(cmd, InsertBlock):
        return None, await _insert(ctx, cmd)
    section = _block(ctx, cmd.block)
    if isinstance(cmd, SetFields):
        return section, await _set_fields(ctx, cmd, section)
    if isinstance(cmd, SetStyle):
        return section, _set_style(ctx, cmd, section)
    if isinstance(cmd, SetLook):
        target = section_look.check_look(ctx.code, section, cmd.look)
        return section, {"look": target["key"] if target else None}
    if isinstance(cmd, SetVisible):
        return section, {"visible": cmd.visible}
    if isinstance(cmd, MoveBlock):
        if section.parent_section_id is not None:
            raise _Reject(MSG_NESTED)
        after = _top(ctx, cmd.after)
        if after is not None and after.id == section.id:
            raise _Reject(MSG_SAME)
        return section, {"after_section_id": str(after.id) if after else None}
    if isinstance(cmd, LinkBoard):
        if section.section_type not in board_latest.LATEST_SECTION_TYPES:
            raise _Reject(MSG_NOT_LATEST)
        return section, await _latest_values(
            ctx, section.section_type, cmd.board, cmd.count
        )
    raise _Reject(MSG_UNKNOWN_OP)


def _parse(raw: dict[str, Any]) -> Any:
    op = raw.get("op")
    if isinstance(op, str) and op in FORBIDDEN:
        raise _Reject(MSG_FORBIDDEN.format(label=FORBIDDEN[op]))
    if op not in _KNOWN_OPS:
        raise _Reject(MSG_UNKNOWN_OP)
    try:
        return _ADAPTER.validate_python(raw)
    except ValidationError as exc:
        raise _Reject(MSG_BAD_FORMAT) from exc


async def check_commands(
    db: AsyncSession,
    tenant_id: UUID,
    page_id: UUID,
    aliases: dict[str, AliasTarget],
    commands: list[dict[str, Any]],
) -> list[CommandResult]:
    """명령마다 통과 · 거절 — 저장은 하지 않는다. 페이지가 없으면 PageMissing"""
    page = await load_page(db, tenant_id, page_id)
    sections = await page_sections(db, tenant_id, page)
    ctx = _Ctx(
        db=db,
        tenant_id=tenant_id,
        page=page,
        sections={s.id: s for s in sections},
        aliases=aliases,
        code=await code_layout.current_code(db, tenant_id),
    )
    results: list[CommandResult] = []
    for index, raw in enumerate(commands):
        op = raw.get("op") if isinstance(raw.get("op"), str) else None
        block = raw.get("block") if isinstance(raw.get("block"), str) else None
        try:
            cmd = _parse(raw)
            section, after = await _check_one(ctx, cmd)
        except _Reject as exc:
            results.append(
                CommandResult(
                    index=index, op=op, ok=False, reason=exc.reason, block=block
                )
            )
            continue
        except section_look.LookError as exc:
            results.append(
                CommandResult(
                    index=index, op=op, ok=False, reason=exc.message, block=block
                )
            )
            continue
        except ValueError as exc:
            # 칸 · 게시판 · 내 디자인 검사 (사람이 저장할 때와 같은 문구)
            results.append(
                CommandResult(
                    index=index, op=op, ok=False, reason=str(exc), block=block
                )
            )
            continue
        results.append(
            CommandResult(
                index=index,
                op=op,
                ok=True,
                block=block,
                section_id=section.id if section else None,
                after=after,
            )
        )
    return results
