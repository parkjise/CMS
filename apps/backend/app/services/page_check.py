"""발행 전 검사 (T-276, 계획서 v2.0 V3-12 · 원본 PM-06 "발행 시 필수 요소 · 링크 ·
데이터 참조 · 이미지 대체 텍스트 검사").

페이지 초안(섹션 표)에서 숨기지 않은 섹션만 본다.

- 오류(error) — 발행을 막는다: 꼭 있어야 하는 칸이 비었다 · 버튼 글자는 있는데 주소가
  없다 · 지운 콘텐츠 유형 · 게시판 · 공통 블록을 가리킨다
- 경고(warning) — 알리고 발행은 된다: 연결 대상을 아직 고르지 않았다 · 공개된 항목이
  없다 · 내부 링크가 없는/휴지통/비공개 페이지를 가리킨다 · 사진 대체 텍스트가 비었다

내부 링크는 형식이 여러 가지라(사업체 주소 포함/생략, 게시판 · 회원 화면) 틀리게
막지 않도록 경고로만 둔다.
"""

import json
import re
from typing import Any, Literal, TypedDict
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.models.board import Board, BoardPost
from app.models.content import (
    STATUS_PUBLISHED,
    ContentBlock,
    ContentItem,
    ContentType,
)
from app.models.page import Page, PageRedirect
from app.models.section import Section
from app.models.tenant import Tenant
from app.services import data_binding

ERROR: Literal["error"] = "error"
WARNING: Literal["warning"] = "warning"

CODE_REQUIRED = "REQUIRED_EMPTY"
CODE_LINK_MISSING = "LINK_URL_EMPTY"
CODE_REF_DELETED = "REF_DELETED"
CODE_REF_NOT_SET = "REF_NOT_SET"
CODE_REF_INACTIVE = "REF_INACTIVE"
CODE_REF_EMPTY = "REF_EMPTY"
CODE_LINK_BROKEN = "LINK_BROKEN"
CODE_LINK_TRASHED = "LINK_TRASHED"
CODE_LINK_PRIVATE = "LINK_PRIVATE"
CODE_ALT_MISSING = "ALT_MISSING"
CODE_REVIEW = "REVIEW_NEEDED"

HOME_PAGE = "home"
POST_PUBLISHED = "PUBLISHED"

# 꼭 있어야 하는 칸 — 테마형 위젯만 (코드형 템플릿 칸은 템플릿마다 달라 보지 않는다)
# 값 하나: 그 칸 / 튜플: 그중 하나라도
REQUIRED: dict[str, list[str | tuple[str, ...]]] = {
    "HERO_BANNER": ["main_title"],
    "CTA": ["main_title"],
    "TEXT": [("section_title", "body")],
    "CARD_GRID": ["cards"],
    "FAQ": ["faq_items"],
    "MAP": ["address"],
}
# 버튼 글자 칸 → 주소 칸 (글자가 있으면 주소도 있어야 한다)
BUTTON_LINKS: dict[str, str] = {"cta_text": "cta_url"}

# 사업체 주소 뒤 정적 화면 — 페이지 주소가 아니다 (apps/client app/[tenant_slug])
SYSTEM_SEGMENTS = frozenset(
    {"b", "login", "member", "notice", "paused", "preview", "privacy", "terms"}
)
_HREF = re.compile(r"""href\s*=\s*["']([^"']+)["']""", re.IGNORECASE)
_IMAGE_URL = "image_url"
_MEDIA_WORDS = ("image", "icon", "video", "thumb", "poster", "logo", "photo", "src")
# 파일 주소(확장자) · 정적 파일 폴더는 페이지가 아니다
_FILE_PATH = re.compile(r"\.[a-z0-9]{2,5}$", re.IGNORECASE)
_STATIC_PREFIXES = ("templates", "uploads", "_next", "static", "images")
_ALT = "image_alt"

MSG_REQUIRED = "꼭 필요한 칸이 비었어요: {field}"
MSG_LINK_MISSING = "버튼 글자는 있는데 이동할 주소가 비었어요."
MSG_TYPE_DELETED = "연결한 콘텐츠 유형이 지워졌어요. 유형을 다시 골라 주세요."
MSG_BOARD_DELETED = "연결한 게시판이 지워졌어요. 게시판을 다시 골라 주세요."
MSG_BLOCK_DELETED = (
    "연결한 공통 블록이 지워졌어요. 연결을 풀거나 다른 블록을 골라 주세요."
)
MSG_TYPE_NOT_SET = "보여 줄 콘텐츠 유형을 아직 고르지 않아 홈페이지에 보이지 않아요."
MSG_BOARD_NOT_SET = "보여 줄 게시판을 아직 고르지 않아 홈페이지에 보이지 않아요."
MSG_BOARD_INACTIVE = "연결한 게시판이 운영 중지 상태예요."
MSG_TYPE_INACTIVE = "연결한 콘텐츠 유형을 꺼 둬서 홈페이지에 보이지 않아요."
MSG_TYPE_EMPTY = "연결한 유형에 공개된 항목이 없어 빈 결과 문구가 보여요."
MSG_LINK_BROKEN = "없는 페이지로 가는 링크예요: {path}"
MSG_LINK_TRASHED = "휴지통에 있는 페이지로 가는 링크예요: {path}"
MSG_LINK_PRIVATE = "비공개 페이지로 가는 링크예요: {path}"
# 요소 링크 (T-417) — 고른 섹션 · 게시글이 없어졌다
MSG_ANCHOR_GONE = "링크로 고른 섹션이 이 페이지에 없어요."
MSG_POST_GONE = "링크로 고른 게시글이 지워졌거나 공개되지 않았어요."
MSG_ALT_MISSING = "사진 대체 텍스트(설명)가 비었어요."
# 확인 필요 (T-396) — AI 가 예시로 둔 가격 · 영업시간 · 주소 · 후기 등
MSG_REVIEW = "확인 필요 칸이 남았어요{field}. 고치거나 [확인했어요]를 눌러 주세요."
MSG_REVIEW_BLOCK = (
    "AI 가 예시 글을 넣은 블록이에요. 확인하고 [확인했어요]를 눌러 주세요."
)
REVIEW_ALL = "*"

# 지금 칸 이름 → 사람이 읽는 이름 (관리자 fieldLabels 와 같은 말)
FIELD_NAMES: dict[str, str] = {
    "main_title": "제목",
    "section_title": "섹션 제목",
    "body": "본문",
    "cards": "카드",
    "faq_items": "질문 · 답변",
    "address": "주소",
}

_LINK_TYPES = {"CONTENT_LIST": "content_type", "BOARD_LATEST": "latest_board"}
_UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")


class Issue(TypedDict):
    level: Literal["error", "warning"]
    code: str
    message: str
    page_key: str
    section_id: str | None
    section_label: str | None
    field_key: str | None


def _issue(
    level: Literal["error", "warning"],
    code: str,
    message: str,
    page_key: str,
    section: Section | None = None,
    field_key: str | None = None,
) -> Issue:
    return {
        "level": level,
        "code": code,
        "message": message,
        "page_key": page_key,
        "section_id": str(section.id) if section else None,
        "section_label": section.label if section else None,
        "field_key": field_key,
    }


def _filled(value: str | None) -> bool:
    if value is None:
        return False
    text = re.sub(r"<[^>]+>", "", value).strip()
    return text not in ("", "[]", "{}")


def _json_list(value: str | None) -> list[dict[str, Any]]:
    text = (value or "").strip()
    if not text.startswith("["):
        return []
    try:
        data = json.loads(text)
    except ValueError:
        return []
    return [d for d in data if isinstance(d, dict)] if isinstance(data, list) else []


def _uuid(value: str | None) -> UUID | None:
    text = (value or "").strip()
    return UUID(text) if _UUID.match(text) else None


class _Site:
    """링크 · 참조 검사에 쓰는 사업체 정보 — 페이지 하나 검사할 때 한 번 읽는다."""

    def __init__(self) -> None:
        self.slug = ""
        self.live: set[str] = set()
        self.trashed: set[str] = set()
        self.private: set[str] = set()
        self.redirects: set[str] = set()
        # 요소 링크 검사 (T-417) — 페이지마다 보이는 섹션 · 공개된 게시글
        self.page_sections: dict[str, set[str]] = {}
        self.posts: set[tuple[str, str]] = set()

    @classmethod
    async def load(cls, db: AsyncSession, tenant_id: UUID) -> "_Site":
        site = cls()
        tenant = await db.get(Tenant, tenant_id)
        site.slug = tenant.slug if tenant else ""
        pages = (
            await db.execute(select(Page).where(Page.tenant_id == tenant_id))
        ).scalars()
        for page in pages:
            if page.deleted_at is not None:
                site.trashed.add(page.page_key)
                continue
            site.live.add(page.page_key)
            if not page.is_public:
                site.private.add(page.page_key)
        site.trashed -= site.live
        site.redirects = set(
            (
                await db.execute(
                    select(PageRedirect.from_key).where(
                        PageRedirect.tenant_id == tenant_id
                    )
                )
            ).scalars()
        )
        return site

    def page_problem(self, key: str) -> tuple[str, str] | None:
        """요소 링크가 고른 페이지 키의 문제 (T-417)"""
        label = f"/{key}"
        if key == HOME_PAGE or key in self.redirects:
            return None
        if key in self.live:
            if key in self.private:
                return CODE_LINK_PRIVATE, MSG_LINK_PRIVATE.format(path=label)
            return None
        if key in self.trashed:
            return CODE_LINK_TRASHED, MSG_LINK_TRASHED.format(path=label)
        return CODE_LINK_BROKEN, MSG_LINK_BROKEN.format(path=label)

    def element_link_problem(self, link: Any, page_key: str) -> tuple[str, str] | None:
        """style.link 한 칸의 문제 — 다른 사이트 · 전화 · 메일 · 파일은 보지 않는다"""
        if not isinstance(link, dict):
            return None
        kind = link.get("kind")
        if kind == "page" and isinstance(link.get("page"), str):
            return self.page_problem(link["page"])
        if kind == "anchor":
            if str(link.get("section")) not in self.page_sections.get(page_key, set()):
                return CODE_LINK_BROKEN, MSG_ANCHOR_GONE
        if kind == "post":
            if (str(link.get("board")), str(link.get("post"))) not in self.posts:
                return CODE_LINK_BROKEN, MSG_POST_GONE
        return None

    def link_problem(self, url: str) -> tuple[str, str] | None:
        """내부 링크(/…)가 가리키는 페이지 문제 → (코드, 문구). 외부 · 시스템은 None."""
        if not url.startswith("/") or url.startswith("//"):
            return None
        path = re.split(r"[?#]", url, maxsplit=1)[0].strip("/")
        parts = [p for p in path.split("/") if p]
        if parts and self.slug and parts[0] == self.slug:
            parts = parts[1:]
        if not parts or parts[0] in SYSTEM_SEGMENTS or parts[0] == HOME_PAGE:
            return None
        if parts[0] in _STATIC_PREFIXES or _FILE_PATH.search(parts[-1]):
            return None
        key = "/".join(parts)
        if key in self.live:
            if key in self.private:
                return CODE_LINK_PRIVATE, MSG_LINK_PRIVATE.format(path=url)
            return None
        if key in self.redirects:
            return None
        if key in self.trashed:
            return CODE_LINK_TRASHED, MSG_LINK_TRASHED.format(path=url)
        return CODE_LINK_BROKEN, MSG_LINK_BROKEN.format(path=url)


_PAGE_VALUE = re.compile(r"^page:([a-z0-9][a-z0-9/-]{0,99})$")
_POST_VALUE = re.compile(r"^post:([a-z0-9-]{1,60}):([0-9a-f-]{36})$")
_ANCHOR_VALUE = re.compile(r"^#section-([0-9a-f-]{36})$")


def _value_link(url: str) -> dict[str, str] | None:
    """주소 칸 글자 중 요소 링크와 같은 뜻인 것 (스튜디오 [링크] 칸이 쓴다)"""
    if m := _PAGE_VALUE.match(url):
        return {"kind": "page", "page": m.group(1)}
    if m := _POST_VALUE.match(url):
        return {"kind": "post", "board": m.group(1), "post": m.group(2)}
    if m := _ANCHOR_VALUE.match(url):
        return {"kind": "anchor", "section": m.group(1)}
    return None


def _is_link_key(key: str) -> bool:
    """이동 주소 칸 — *_url 중 사진 · 아이콘 · 영상 같은 파일 칸은 뺀다."""
    if not key.endswith("_url"):
        return False
    return not any(word in key for word in _MEDIA_WORDS)


def _links(field_key: str, value: str | None) -> list[str]:
    """칸 값 안의 주소 — 주소 칸 · 목록 안 주소 칸 · 서식 글 href."""
    found: list[str] = []
    text = (value or "").strip()
    if not text:
        return found
    if _is_link_key(field_key):
        found.append(text)
    for item in _json_list(text):
        for key, val in item.items():
            if _is_link_key(key) and isinstance(val, str) and val.strip():
                found.append(val.strip())
    found.extend(m.group(1).strip() for m in _HREF.finditer(text))
    return found


def _missing_alt(section_type: str, values: dict[str, str | None]) -> list[str]:
    """대체 텍스트가 빈 사진 칸 — 대체 텍스트 칸이 있는 사진만 (배경 사진은 꾸밈용)."""
    fields: list[str] = []
    for key, value in values.items():
        if not key.endswith(_IMAGE_URL) or not _filled(value):
            continue
        alt_key = key[: -len(_IMAGE_URL)] + _ALT
        if alt_key in values and not _filled(values[alt_key]):
            fields.append(key)
    for key, value in values.items():
        items = _json_list(value)
        if not items:
            continue
        for item in items:
            image = item.get(_IMAGE_URL)
            if not isinstance(image, str) or not image.strip():
                continue
            # 갤러리는 사진 설명(caption)이 대체 텍스트 · 카드는 image_alt (T-276)
            alt = item.get("caption") if section_type == "GALLERY" else item.get(_ALT)
            needs_alt = section_type in ("GALLERY", "CARD_GRID") or _ALT in item
            if needs_alt and not (isinstance(alt, str) and alt.strip()):
                fields.append(key)
                break
    return fields


async def _refs(
    db: AsyncSession, sections: list[Section]
) -> tuple[dict[UUID, ContentType], dict[UUID, Board], dict[UUID, ContentBlock]]:
    """섹션이 가리키는 유형 · 게시판 · 블록 (지운 것 포함)."""
    type_ids: set[UUID] = set()
    board_ids: set[UUID] = set()
    block_ids = {s.block_id for s in sections if s.block_id}
    for section in sections:
        field = _LINK_TYPES.get(section.section_type)
        if field is None:
            continue
        values = {s.field_key: s.field_value for s in section.settings}
        target = _uuid(values.get(field))
        if target is None:
            continue
        (type_ids if section.section_type == "CONTENT_LIST" else board_ids).add(target)
    types = (
        {
            t.id: t
            for t in (
                await db.execute(
                    select(ContentType).where(ContentType.id.in_(type_ids))
                )
            ).scalars()
        }
        if type_ids
        else {}
    )
    boards = (
        {
            b.id: b
            for b in (
                await db.execute(select(Board).where(Board.id.in_(board_ids)))
            ).scalars()
        }
        if board_ids
        else {}
    )
    blocks = (
        {
            b.id: b
            for b in (
                await db.execute(
                    select(ContentBlock).where(ContentBlock.id.in_(block_ids))
                )
            ).scalars()
        }
        if block_ids
        else {}
    )
    return types, boards, blocks


async def _published_counts(db: AsyncSession, type_ids: list[UUID]) -> dict[UUID, int]:
    if not type_ids:
        return {}
    rows = await db.execute(
        select(ContentItem.type_id, func.count())
        .where(
            ContentItem.type_id.in_(type_ids),
            ContentItem.deleted_at.is_(None),
            ContentItem.status == STATUS_PUBLISHED,
        )
        .group_by(ContentItem.type_id)
    )
    return {type_id: count for type_id, count in rows.all()}


def _check_section(
    section: Section,
    page_key: str,
    site: _Site,
    types: dict[UUID, ContentType],
    boards: dict[UUID, Board],
    blocks: dict[UUID, ContentBlock],
    counts: dict[UUID, int],
    connected: list[dict] | None = None,
) -> list[Issue]:
    """connected: 데이터 연결한 위젯이면 그 연결의 문제 (T-283) — 그때는 연결 결과로
    바뀌는 칸(카드 · 질문 목록 등)의 필수 검사를 하지 않는다."""
    issues: list[Issue] = []
    values = {s.field_key: s.field_value for s in section.settings}
    bound = (
        data_binding.bound_settings(data_binding.loaded_widget(section))
        if connected is not None
        else set()
    )

    def add(level: Literal["error", "warning"], code: str, message: str, field=None):
        issues.append(_issue(level, code, message, page_key, section, field))

    # 필수 칸 — 연결 블록 섹션은 블록 칸을 쓰므로 보지 않는다
    if section.block_id is None:
        for rule in REQUIRED.get(section.section_type, []):
            keys = rule if isinstance(rule, tuple) else (rule,)
            if bound & set(keys):
                continue
            if not any(_filled(values.get(k)) for k in keys):
                name = " · ".join(FIELD_NAMES.get(k, k) for k in keys)
                add(ERROR, CODE_REQUIRED, MSG_REQUIRED.format(field=name), keys[0])
        for text_key, url_key in BUTTON_LINKS.items():
            if _filled(values.get(text_key)) and not _filled(values.get(url_key)):
                add(ERROR, CODE_LINK_MISSING, MSG_LINK_MISSING, url_key)

    # 연결 데이터
    if section.block_id is not None:
        block = blocks.get(section.block_id)
        if block is None or block.deleted_at is not None:
            add(ERROR, CODE_REF_DELETED, MSG_BLOCK_DELETED)
    field = _LINK_TYPES.get(section.section_type)
    if field is not None and section.block_id is None:
        target = _uuid(values.get(field))
        is_content = section.section_type == "CONTENT_LIST"
        if target is None:
            msg = MSG_TYPE_NOT_SET if is_content else MSG_BOARD_NOT_SET
            add(WARNING, CODE_REF_NOT_SET, msg, field)
        elif is_content:
            ctype = types.get(target)
            if ctype is None or ctype.deleted_at is not None:
                add(ERROR, CODE_REF_DELETED, MSG_TYPE_DELETED, field)
            elif not ctype.is_active:
                add(WARNING, CODE_REF_INACTIVE, MSG_TYPE_INACTIVE, field)
            elif not counts.get(target):
                add(WARNING, CODE_REF_EMPTY, MSG_TYPE_EMPTY, field)
        else:
            board = boards.get(target)
            if board is None or board.deleted_at is not None:
                add(ERROR, CODE_REF_DELETED, MSG_BOARD_DELETED, field)
            elif board.status != "ACTIVE":
                add(WARNING, CODE_REF_INACTIVE, MSG_BOARD_INACTIVE, field)

    # 데이터 연결 (T-283) — 원본 지워짐 · 꺼짐 · 매핑 칸 사라짐 · 빈 결과
    for found in connected or []:
        add(
            ERROR if found["level"] == ERROR else WARNING,
            found["code"],
            found["message"],
            found["field"],
        )

    # 내부 링크 — 주소 칸의 page: · post: · #section- 은 요소 링크와 같게 본다 (T-417b)
    for key, value in values.items():
        for url in _links(key, value):
            as_link = _value_link(url)
            problem = (
                site.element_link_problem(as_link, page_key)
                if as_link is not None
                else site.link_problem(url)
            )
            if problem:
                add(WARNING, problem[0], problem[1], key)

    # 요소 링크 (T-417)
    links = (section.style or {}).get("link")
    for path, link in links.items() if isinstance(links, dict) else []:
        problem = site.element_link_problem(link, page_key)
        if problem:
            add(WARNING, problem[0], problem[1], path)

    # 확인 필요 (T-396) — 남아 있으면 공개를 막는다
    for mark in review_marks(section):
        if mark == REVIEW_ALL:
            add(ERROR, CODE_REVIEW, MSG_REVIEW_BLOCK)
        else:
            # 칸 이름을 모르면 영어 열쇠 대신 빼고 — 블록 이름은 따로 보인다
            known = FIELD_NAMES.get(mark)
            where = f": {known}" if known else ""
            add(ERROR, CODE_REVIEW, MSG_REVIEW.format(field=where), mark)

    # 사진 대체 텍스트
    for key in _missing_alt(section.section_type, values):
        add(WARNING, CODE_ALT_MISSING, MSG_ALT_MISSING, key)
    return issues


async def _linked_posts(
    db: AsyncSession, tenant_id: UUID, sections: list[Section]
) -> set[tuple[str, str]]:
    """요소 링크가 고른 게시글 중 공개된 것 — {(게시판 주소 이름, 글 id)}"""
    ids: set[UUID] = set()
    for section in sections:
        style_links = (section.style or {}).get("link")
        found = list(style_links.values()) if isinstance(style_links, dict) else []
        for setting in section.settings:
            for url in _links(setting.field_key, setting.field_value):
                found.append(_value_link(url))
        for link in found:
            if isinstance(link, dict) and link.get("kind") == "post":
                post_id = _uuid(str(link.get("post") or ""))
                if post_id is not None:
                    ids.add(post_id)
    if not ids:
        return set()
    rows = await db.execute(
        select(Board.slug, BoardPost.id)
        .join(
            Board,
            (Board.id == BoardPost.board_id) & (Board.tenant_id == BoardPost.tenant_id),
        )
        .where(
            BoardPost.tenant_id == tenant_id,
            BoardPost.id.in_(ids),
            BoardPost.deleted_at.is_(None),
            BoardPost.status == POST_PUBLISHED,
            Board.deleted_at.is_(None),
        )
    )
    return {(slug, str(post_id)) for slug, post_id in rows.all()}


async def check_pages(
    db: AsyncSession, tenant_id: UUID, page_keys: list[str]
) -> list[Issue]:
    """페이지들의 초안 검사 — 오류 먼저, 섹션 순서대로."""
    if not page_keys:
        return []
    sections = list(
        (
            await db.execute(
                select(Section)
                .where(
                    Section.tenant_id == tenant_id,
                    Section.page_key.in_(page_keys),
                    Section.deleted_at.is_(None),
                )
                .order_by(Section.display_order, Section.created_at)
                .options(selectinload(Section.settings))
            )
        ).scalars()
    )
    hidden = {s.id for s in sections if not s.is_active}
    # 숨긴 섹션 · 숨긴 섹션 안의 섹션은 공개 화면에 없으므로 보지 않는다
    changed = True
    while changed:
        changed = False
        for s in sections:
            if s.id not in hidden and s.parent_section_id in hidden:
                hidden.add(s.id)
                changed = True
    visible = [s for s in sections if s.id not in hidden]
    site = await _Site.load(db, tenant_id)
    for s in visible:
        site.page_sections.setdefault(s.page_key, set()).add(str(s.id))
    site.posts = await _linked_posts(db, tenant_id, visible)
    types, boards, blocks = await _refs(db, visible)
    counts = await _published_counts(
        db, [t.id for t in types.values() if t.deleted_at is None]
    )
    tenant = await db.get(Tenant, tenant_id)
    issues: list[Issue] = []
    for section in visible:
        connected = (
            await data_binding.problems(
                db, tenant, data_binding.loaded_widget(section), section.data_source
            )
            if tenant is not None and data_binding.is_connected(section.data_source)
            else None
        )
        issues.extend(
            _check_section(
                section,
                section.page_key,
                site,
                types,
                boards,
                blocks,
                counts,
                connected,
            )
        )
    return sorted(issues, key=lambda i: 0 if i["level"] == ERROR else 1)


def review_marks(section: Section) -> list[str]:
    """블록의 확인 필요 칸 (블록 디자인 값 style.review, T-394) — '*' 는 블록 전체."""
    marks = (section.style or {}).get("review")
    return [m for m in marks if isinstance(m, str)] if isinstance(marks, list) else []


def reviews_of(issues: list[Issue]) -> list[Issue]:
    return [i for i in issues if i["code"] == CODE_REVIEW]


def errors_of(issues: list[Issue]) -> list[Issue]:
    return [i for i in issues if i["level"] == ERROR]
