"""AI 분류 제안 (T-281, 콘텐츠 관리 기획서 CM-05 'AI 분류 제안').

- content_category: 편집 중인 콘텐츠 하나 — 그 유형 카테고리 중 맞는 것(최대 3개)
- content_classify: 저장된 콘텐츠 여러 개(최대 30) — 콘텐츠마다 카테고리 하나

모델에는 카테고리 이름 · 콘텐츠 번호만 보내고(id 는 안 보냄), 답의 이름을 서버가
다시 그 유형의 카테고리에 맞춘다. 목록에 없는 이름은 '새 카테고리'로 — 만들 위치는
'상위 › 이름'의 상위가 맨 위 카테고리일 때만, 아니면 맨 위.
저장은 하지 않는다(적용은 관리자가).
"""

import re
import uuid
from dataclasses import dataclass, field
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.content import ContentItem
from app.schemas.ai_assist import (
    CLASSIFY_ITEMS_MAX,
    ClassifyAssignment,
    ContentCategoryResult,
    ContentClassifyResult,
    SuggestedCategory,
)
from app.services import content_taxonomy as taxonomy

CATEGORY_CHOICES = 3
CATEGORY_NAME_MAX = 30
NEW_CATEGORIES_MAX = 5
REASON_MAX = 100
ITEM_SUMMARY_HINT = 120
ITEM_TEXT_HINT = 200
NO_ITEMS_MESSAGE = "카테고리 없는 콘텐츠가 없어요. 제안받을 콘텐츠를 골라 주세요."
ITEMS_NOT_FOUND_MESSAGE = "콘텐츠를 찾을 수 없습니다."

PATH_JOIN = " › "
_SEPARATORS = re.compile(r"\s*[›>]\s*")
# 카테고리가 아닌 말 — 오면 버린다
_NOT_CATEGORY = frozenset({"전체", "all", "없음", "카테고리없음", "미분류"})


@dataclass
class KnownCategory:
    id: UUID
    name: str
    path: str
    parent_id: UUID | None


@dataclass
class ClassifyItem:
    id: UUID
    title: str
    category_id: UUID | None


@dataclass
class CategoryCatalog:
    """그 유형의 카테고리 — 이름은 유형 안에서 겹치지 않는다(이름 비교 규칙 그대로)."""

    by_name: dict[str, KnownCategory] = field(default_factory=dict)
    by_id: dict[UUID, KnownCategory] = field(default_factory=dict)
    # 새 카테고리를 그 아래 둘 수 있는 맨 위 카테고리
    tops: dict[str, KnownCategory] = field(default_factory=dict)
    can_create: bool = True
    current: UUID | None = None
    items: list[ClassifyItem] = field(default_factory=list)

    def paths(self) -> list[str]:
        return [c.path for c in self.by_id.values()]

    def path_of(self, category_id: UUID | None) -> str | None:
        known = self.by_id.get(category_id) if category_id else None
        return known.path if known else None


async def load_catalog(
    db: AsyncSession, tenant_id: UUID, type_id: UUID
) -> CategoryCatalog:
    rows = await taxonomy.categories_of(db, tenant_id, type_id)
    names = {r.id: r.name for r in rows}
    catalog = CategoryCatalog(can_create=len(rows) < taxonomy.MAX_CATEGORIES)
    # 맨 위 먼저, 그 아래 하위 — 화면의 트리 순서
    ordered = [r for r in rows if r.parent_id is None]
    ordered = [
        x for top in ordered for x in [top, *(r for r in rows if r.parent_id == top.id)]
    ]
    for row in ordered:
        path = (
            f"{names[row.parent_id]}{PATH_JOIN}{row.name}"
            if row.parent_id in names
            else row.name
        )
        known = KnownCategory(row.id, row.name, path, row.parent_id)
        catalog.by_name[taxonomy.same_name(row.name)] = known
        catalog.by_id[row.id] = known
        if row.parent_id is None:
            catalog.tops[taxonomy.same_name(row.name)] = known
    return catalog


def _node_text(nodes: Any, out: list[str]) -> None:
    """본문 노드(JSON) → 글자만."""
    if isinstance(nodes, list):
        for node in nodes:
            _node_text(node, out)
    elif isinstance(nodes, dict):
        text = nodes.get("text")
        if isinstance(text, str):
            out.append(text)
        _node_text(nodes.get("content"), out)
        _node_text(nodes.get("items"), out)


def body_text(body: Any, limit: int) -> str:
    out: list[str] = []
    _node_text(body, out)
    return " ".join(" ".join(out).split())[:limit]


def _short(raw: Any, limit: int) -> str:
    return " ".join(str(raw or "").split())[:limit]


async def load_items(
    db: AsyncSession, tenant_id: UUID, type_id: UUID, item_ids: list[uuid.UUID]
) -> list[ContentItem]:
    """고른 콘텐츠(그 유형 · 휴지통 밖) — 안 고르면 카테고리 없는 최근 30개."""
    query = select(ContentItem).where(
        ContentItem.tenant_id == tenant_id,
        ContentItem.type_id == type_id,
        ContentItem.deleted_at.is_(None),
        ContentItem.locale == "ko",
    )
    if item_ids:
        rows = {
            r.id: r
            for r in (
                await db.execute(query.where(ContentItem.id.in_(item_ids)))
            ).scalars()
        }
        return [rows[i] for i in dict.fromkeys(item_ids) if i in rows]
    result = await db.execute(
        query.where(ContentItem.category_id.is_(None))
        .order_by(ContentItem.updated_at.desc())
        .limit(CLASSIFY_ITEMS_MAX)
    )
    return list(result.scalars())


def item_facts(catalog: CategoryCatalog, items: list[ContentItem]) -> list[dict]:
    """모델에 보낼 콘텐츠 — 번호 · 제목 · 요약 · 본문 앞부분 · 지금 카테고리."""
    facts: list[dict] = []
    for no, item in enumerate(items, start=1):
        catalog.items.append(ClassifyItem(item.id, item.title, item.category_id))
        entry = {
            "no": no,
            "제목": item.title,
            "요약": _short(item.summary, ITEM_SUMMARY_HINT),
            "본문": body_text(item.body, ITEM_TEXT_HINT),
            "지금 카테고리": catalog.path_of(item.category_id),
        }
        facts.append({k: v for k, v in entry.items() if v not in (None, "")})
    return facts


# ───────────────────────── 답 → 카테고리 ─────────────────────────


def match(catalog: CategoryCatalog, raw: Any, reason: Any) -> SuggestedCategory | None:
    """모델이 쓴 이름 → 있는 카테고리, 없으면 새 카테고리(만들 수 있을 때만)."""
    text = " ".join(str(raw or "").split())
    parts = [p.lstrip("#").strip() for p in _SEPARATORS.split(text)]
    parts = [p for p in parts if p]
    if not parts:
        return None
    leaf = parts[-1]
    key = taxonomy.same_name(leaf)
    why = _short(reason, REASON_MAX)
    known = catalog.by_name.get(key)
    if known is not None:
        return SuggestedCategory(
            category_id=known.id,
            name=known.name,
            path=known.path,
            parent_id=known.parent_id,
            existing=True,
            reason=why,
        )
    if not catalog.can_create or key in _NOT_CATEGORY or len(leaf) > CATEGORY_NAME_MAX:
        return None
    parent = catalog.tops.get(taxonomy.same_name(parts[-2])) if len(parts) > 1 else None
    return SuggestedCategory(
        name=leaf,
        path=f"{parent.name}{PATH_JOIN}{leaf}" if parent else leaf,
        parent_id=parent.id if parent else None,
        existing=False,
        reason=why,
    )


def _entry(raw: Any) -> tuple[Any, Any]:
    if isinstance(raw, dict):
        return raw.get("category"), raw.get("reason")
    return raw, None


def _key(s: SuggestedCategory) -> str:
    return str(s.category_id) if s.category_id else taxonomy.same_name(s.name)


def category_result(parsed: dict, catalog: CategoryCatalog) -> ContentCategoryResult:
    """맞는 순서 최대 3개 — 겹치면 하나만, 지금 카테고리면 current."""
    raw = parsed.get("choices")
    if not isinstance(raw, list):
        raise ValueError("choices 가 목록이 아닙니다.")
    choices: list[SuggestedCategory] = []
    seen: set[str] = set()
    for entry in raw:
        name, reason = _entry(entry)
        suggestion = match(catalog, name, reason)
        if suggestion is None or _key(suggestion) in seen:
            continue
        seen.add(_key(suggestion))
        suggestion.current = (
            suggestion.category_id is not None
            and suggestion.category_id == catalog.current
        )
        choices.append(suggestion)
    if not choices:
        raise ValueError("제안할 카테고리가 없습니다.")
    return ContentCategoryResult(choices=choices[:CATEGORY_CHOICES])


def classify_result(parsed: dict, catalog: CategoryCatalog) -> ContentClassifyResult:
    """콘텐츠 번호마다 하나 — 지금 그대로인 것 · 없는 번호는 빼고, 새 이름은 5개까지.

    같은 새 이름은 처음 쓴 표기 · 위치로 맞춘다(적용할 때 한 번만 만들어지게).
    """
    raw = parsed.get("assignments")
    if not isinstance(raw, list):
        raise ValueError("assignments 가 목록이 아닙니다.")
    new_names: dict[str, SuggestedCategory] = {}
    done: set[int] = set()
    assignments: list[ClassifyAssignment] = []
    for entry in raw:
        if not isinstance(entry, dict):
            continue
        try:
            no = int(entry.get("no"))  # type: ignore[arg-type]
        except (TypeError, ValueError):
            continue
        if no in done or not 1 <= no <= len(catalog.items):
            continue
        done.add(no)
        item = catalog.items[no - 1]
        suggestion = match(catalog, entry.get("category"), entry.get("reason"))
        if suggestion is None:
            continue
        if suggestion.existing:
            if suggestion.category_id == item.category_id:
                continue
        else:
            key = taxonomy.same_name(suggestion.name)
            first = new_names.get(key)
            if first is None:
                if len(new_names) >= NEW_CATEGORIES_MAX:
                    continue
                new_names[key] = suggestion
            else:
                suggestion = first.model_copy(update={"reason": suggestion.reason})
        assignments.append(
            ClassifyAssignment(
                item_id=item.id,
                title=item.title,
                current_path=catalog.path_of(item.category_id),
                suggestion=suggestion,
            )
        )
    return ContentClassifyResult(
        assignments=assignments,
        asked=len(catalog.items),
        unchanged=len(catalog.items) - len(assignments),
    )
