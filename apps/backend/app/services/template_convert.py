"""새 템플릿이 그리지 못하는 블록을 공통 블록으로 바꾸는 규칙 (T-359, 전환 기획서 4.2).

DB 를 읽지 않는 순수 함수만 — 칸 값({key: Value})을 받아 공통 블록 목록을 돌려준다.
`template_keep` 이 이 결과로 사본 블록을 만든다.

- 종류를 아는 목록은 칸 이름을 맞춰 옮긴다 — 항목 수 · 순서 · 항목 id · 대체 텍스트 ·
  링크를 그대로. 묶어 둔 목록(연혁 연도 → 월 → 사건, 고객사 묶음, 사업장 줄,
  카드 사양)은 먼저 항목 한 줄씩으로 푼다
  - 문답 → 자주 묻는 질문, 연도 · 사건 → 타임라인, 직책 · 이름 → 직원 소개,
    가격 · 이름표 · 값 → 표, 사진만 → 갤러리, 링크 목록(자료실 · 채용) → 목록,
    나머지 → 카드
- 그 밖의 칸은 제목(작은 제목 · 제목 · 부제목) · 사진 · 본문 · 버튼으로 모아
  사진과 글 · 서식 본문 · 제목 · 버튼 블록으로, 주소 · 지도 칸이 있으면 지도
  블록으로 — 원래 순서대로
- 재현할 수 없는 칸(동영상 · 알 수 없는 묶음)은 `problems` 로 — 고객이 넣은 값이면
  전환을 막는다(원본은 보관된 채 그대로)
- 단순하게 옮긴 칸(이름만 바뀐 글자 칸 · 항목 칸)은 출처를 남겨, 원래 템플릿으로
  돌아갈 때 사본에서 고친 글을 원본에 다시 옮긴다 (`invert`)
"""

import json
import re
from dataclasses import dataclass, field
from typing import Any

LAYOUT = "layout"
TABLE_COLUMNS = 6  # data_binding.TABLE_COLUMNS 와 같게

# 모양 · 기능 설정 칸 — 옮기지 않는다
CONFIG_KEYS = frozenset(
    {
        LAYOUT,
        "tone",
        "head_style",
        "variant",
        "category",
        "plain",
        "open_first",
        "anchor",
        "board",
        "align",
        "image_side",
        "page_size",
        "currency",
        "step_prefix",
        "sample_badge",
        "category_order",
        "hint",
        "scroll_label",
        "empty",
        "max_guests",
        "min_guests",
        "times",
        "topics",
        # 연혁 구간 탭 — 연도에서 다시 계산하는 값
        "ranges",
    }
)
# 화면 이름표 · 내부 링크 칸 — 옮기지 않는다 (버튼 글자는 버튼으로 따로)
_UI_SUFFIXES = ("_label", "_placeholder", "_page", "_class", "_icon")
_URL_SUFFIX = "_url"

# 동영상 칸 — 공통 블록에 영상이 없다
VIDEO_KEYS = frozenset({"video_url", "video_id", "videos", "youtube_url"})

EYEBROW_KEYS = ("eyebrow", "kicker", "tag")
TITLE_KEYS = ("title", "headline", "name", "title_it", "name_it")
TITLE_EXTRA_KEYS = ("title_em", "title_strong")
SUBTITLE_KEYS = ("subtitle", "lead", "description", "desc", "tagline")
BODY_KEYS = ("body", "paragraphs", "content", "text", "quote")
IMAGE_KEYS = ("image_url", "main_image_url", "photo_url")
ALT_KEYS = ("image_alt", "alt", "image_caption", "caption")
BUTTON_PAIRS = (
    ("button_label", "button_url"),
    ("primary_label", "primary_url"),
    ("link_label", "link_url"),
    ("secondary_label", "secondary_url"),
)
# 지도 블록이 되는 칸
MAP_KEYS = ("address", "map_embed_url")
MAP_DETAIL_KEYS = ("directions", "transit", "parking", "notes", "closed_note")

_SAFE_LINK = re.compile(r"^(https?://|mailto:|tel:|/(?!/)|#)", re.IGNORECASE)

# 항목 칸 — 공통 칸 ← 원본 칸 후보 (앞이 먼저)
ITEM_IMAGE = ("image_url", "logo_url", "photo_url")
ITEM_ALT = ("image_alt", "alt")
ITEM_TITLE = ("title", "name", "subject", "title_it", "name_it", "label", "question")
ITEM_DESC = ("description", "desc", "text", "answer", "body", "sub", "quote", "value")
ITEM_TAG = ("tag", "category", "group", "eyebrow", "meta", "en", "status", "date")
ITEM_LINK = ("link_url", "url", "file_url", "apply_url")
ITEM_LINK_LABEL = ("link_label", "apply_label")
# 항목에서 옮기지 않는 칸 — 아이콘 · 내부 연결
ITEM_SKIP = frozenset({"id", "icon", "icon_class", "icon_url", "page", "thumb_url"})
TABLE_LABELS = {
    "group": "분류",
    "name": "이름",
    "title": "이름",
    "price": "가격",
    "description": "설명",
    "label": "항목",
    "value": "내용",
    "time": "시간",
    "days": "요일",
    "tag": "구분",
    "unit": "단위",
}

# 공통 배치 — section_manage.COMMON_LAYOUTS
HEADING = "common-heading"
RICHTEXT = "common-richtext"
MEDIA = "common-media"
BUTTON = "common-button"
CARDS = "common-cards"
LIST = "common-list"
GALLERY = "common-gallery"
TIMELINE = "common-timeline"
FAQ = "common-faq"
TABLE = "common-table"
MAP = "common-map"
TEAM = "common-team"
ORG = "common-org"
# 공통 배치의 항목 목록 칸 — data_binding.COMMON_WIDGETS 의 setting_key
LIST_KEYS = {
    CARDS: "items",
    LIST: "items",
    GALLERY: "photos",
    TIMELINE: "events",
    FAQ: "faqs",
    TABLE: "rows",
    TEAM: "members",
    ORG: "branches",
}
# 조직도 맨 위 칸 (다이나 corp-org 와 공통 조직도가 같은 이름)
ORG_ROOT_KEYS = ("root_label", "root_title", "root_text")


@dataclass
class Value:
    """칸 값 — 목록(JSON) 칸은 풀어 둔다. sample 은 예시 그대로인가"""

    value: Any
    sample: bool


@dataclass
class Block:
    """만들 공통 블록 하나 — settings {key: (값, 예시인가)}.

    scalars {공통 칸: 원본 칸} · items (공통 목록 칸, 원본 목록 칸, {공통 항목 칸: 원본
    항목 칸}) 는 이름만 바꿔 옮긴 칸 — 원래 템플릿으로 돌아갈 때 거꾸로 옮긴다.
    """

    layout: str
    settings: dict[str, tuple[Any, bool]] = field(default_factory=dict)
    scalars: dict[str, str] = field(default_factory=dict)
    items: tuple[str, str, dict[str, str]] | None = None
    # 고를 수 있는 다른 디자인 (T-362) — 항목을 잃지 않는 공통 목록, 기본값이 먼저
    candidates: list[str] = field(default_factory=list)


@dataclass
class Conversion:
    blocks: list[Block]
    # 재현할 수 없는 칸 이름 — 고객이 넣은 값이면 전환을 막는다
    problems: list[str]
    # 고객이 넣은 값 중 재현할 수 없는 칸 (problems 중 예시가 아닌 것)
    edited_problems: list[str]
    # 다른 디자인을 고를 수 있는 목록 블록 (T-362) — 블록마다 하나, 첫 목록
    choice: Block | None = None
    # 규칙이 고른 기본 디자인
    default_layout: str | None = None


def _blank(value: Any) -> bool:
    if value is None:
        return True
    if isinstance(value, str):
        return value.strip() == ""
    if isinstance(value, (list, dict)):
        return len(value) == 0
    return False


def ui_key(key: str) -> bool:
    """옮기지 않는 칸 — 모양 설정 · 이름표 · 내부 링크"""
    return key in CONFIG_KEYS or key.endswith(_UI_SUFFIXES)


def edited(fields: dict[str, Value]) -> bool:
    """고객이 고친 블록 — 예시가 아니고 비어 있지 않은 칸이 있다 (모양 설정 제외)"""
    return any(
        not v.sample and not _blank(v.value) and key not in CONFIG_KEYS
        for key, v in fields.items()
    )


def _text(value: Any) -> str:
    if isinstance(value, str):
        return value
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return str(value)
    return ""


# ── 묶어 둔 목록을 항목 한 줄씩으로 ────────────────────────────────────────


def _flat_history(years: list[Any]) -> list[dict[str, Any]]:
    """연혁 연도 → 월 → 사건 을 사건 한 줄씩 (화면 순서 그대로)"""
    events: list[dict[str, Any]] = []
    for year in years:
        if not isinstance(year, dict):
            continue
        for month in year.get("months") or []:
            if not isinstance(month, dict):
                continue
            for event in month.get("events") or []:
                if not isinstance(event, dict):
                    continue
                row = {
                    "year": _text(year.get("year")),
                    "event": _text(event.get("text")),
                }
                if month.get("month"):
                    row["month"] = _text(month.get("month"))
                if event.get("highlight"):
                    row["highlight"] = "true"
                events.append(row)
    return events


def _flat_partners(groups: list[Any]) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for group in groups:
        if not isinstance(group, dict):
            continue
        for partner in group.get("partners") or []:
            if isinstance(partner, dict):
                row = {"name": _text(partner.get("name")), "group": group.get("title")}
                if partner.get("logo_url"):
                    row["logo_url"] = partner["logo_url"]
                rows.append(row)
    return rows


def _pairs_text(pairs: list[Any]) -> str:
    """[{label, value}] → 줄마다 '이름: 값'"""
    lines = []
    for pair in pairs:
        if isinstance(pair, dict):
            label, value = _text(pair.get("label")), _text(pair.get("value"))
            lines.append(f"{label}: {value}" if label else value)
        elif isinstance(pair, str):
            lines.append(pair)
    return "\n".join(line for line in lines if line.strip())


def _flat_item(item: dict[str, Any]) -> tuple[dict[str, Any], bool]:
    """항목 안 목록 — 글자 목록은 쉼표로, 이름 · 값 목록은 줄로. (항목, 풀지 못한 칸)"""
    out: dict[str, Any] = {}
    stuck = False
    for key, value in item.items():
        if isinstance(value, list):
            if all(isinstance(v, str) for v in value):
                out[key] = ", ".join(v for v in value if v.strip())
            elif all(isinstance(v, dict) and "value" in v for v in value):
                out[key] = _pairs_text(value)
            else:
                stuck = stuck or not _blank(value)
        elif isinstance(value, dict):
            stuck = stuck or not _blank(value)
        else:
            out[key] = value
    return out, stuck


def _normalize_list(key: str, value: list[Any]) -> tuple[list[Any], bool]:
    """묶어 둔 목록을 항목 한 줄씩 — (항목들, 묶음을 풀었는가)"""
    dicts = [v for v in value if isinstance(v, dict)]
    if dicts and all("months" in d for d in dicts):
        return _flat_history(dicts), True
    if dicts and all("partners" in d for d in dicts):
        return _flat_partners(dicts), True
    if key == "sites" and dicts:
        rows = []
        for site in dicts:
            row = {k: v for k, v in site.items() if k != "lines"}
            lines = _pairs_text(site.get("lines") or [])
            if lines:
                desc = _text(row.get("description"))
                row["description"] = f"{desc}\n{lines}" if desc else lines
            rows.append(row)
        return rows, True
    return value, False


# ── 항목 목록 → 공통 반복 블록 ───────────────────────────────────────────


def _first(keys: set[str], candidates: tuple[str, ...], used: set[str]) -> str | None:
    return next((k for k in candidates if k in keys and k not in used), None)


def _item_layout(keys: set[str]) -> str:
    if "question" in keys and "answer" in keys:
        return FAQ
    if "year" in keys and ("event" in keys or "text" in keys):
        return TIMELINE
    if "role" in keys and "name" in keys:
        return TEAM
    if "price" in keys:
        return TABLE
    has_image = any(k in keys for k in ITEM_IMAGE)
    has_title = any(k in keys for k in ITEM_TITLE[:5])
    if "label" in keys and ({"value", "time"} & keys) and not has_image:
        return TABLE
    if has_image and not has_title:
        return GALLERY
    if not has_image and any(k in keys for k in ITEM_LINK):
        return LIST
    return CARDS


def _item_map(layout: str, keys: set[str]) -> dict[str, str]:
    """공통 항목 칸 → 원본 항목 칸 (표 제외)"""
    used: set[str] = set()
    plan: list[tuple[str, tuple[str, ...]]]
    if layout == FAQ:
        plan = [("question", ("question",)), ("answer", ("answer",))]
    elif layout == TIMELINE:
        plan = [
            ("year", ("year",)),
            ("month", ("month",)),
            ("event", ("event", "text", "title")),
            ("highlight", ("highlight",)),
        ]
    elif layout == TEAM:
        plan = [
            ("image_url", ITEM_IMAGE),
            ("image_alt", ITEM_ALT),
            ("role", ("role",)),
            ("name", ("name",)),
            ("field", ("field", "fields")),
            ("description", ("description", "desc", "quote", "career", "text")),
        ]
    elif layout == GALLERY:
        plan = [
            ("image_url", ITEM_IMAGE),
            ("alt", ITEM_ALT),
            ("caption", ("caption", "quote", "description", "text")),
        ]
    elif layout == LIST:
        plan = [
            ("title", ITEM_TITLE),
            ("description", ITEM_DESC),
            ("link_label", ITEM_LINK_LABEL),
            ("link_url", ITEM_LINK),
        ]
    else:
        plan = [
            ("image_url", ITEM_IMAGE),
            ("image_alt", ITEM_ALT),
            ("title", ITEM_TITLE),
            ("tag", ITEM_TAG),
            ("description", ITEM_DESC),
            ("link_label", ITEM_LINK_LABEL),
            ("link_url", ITEM_LINK),
        ]
    mapping: dict[str, str] = {}
    for target, candidates in plan:
        found = _first(keys, candidates, used)
        if found is not None:
            mapping[target] = found
            used.add(found)
    return mapping


# 다른 디자인 후보로 볼 공통 목록 (T-362) — 표 · 조직도는 구조가 달라 빼둔다
CHOICE_LAYOUTS = (CARDS, LIST, GALLERY, TIMELINE, FAQ, TEAM)
# 그 디자인이 꼭 받아야 하는 칸 — 없으면 후보가 아니다
_REQUIRED = {
    GALLERY: ("image_url",),
    TIMELINE: ("year", "event"),
    FAQ: ("question", "answer"),
    TEAM: ("role", "name"),
}


def _has_image(item: dict[str, Any]) -> bool:
    return any(not _blank(item.get(k)) for k in ITEM_IMAGE)


def _lossless(layout: str, keys: set[str], items: list[dict[str, Any]]) -> bool:
    """이 디자인으로 바꿔도 항목 수 · 순서 · 값을 하나도 잃지 않나 (T-362)"""
    mapping = _item_map(layout, keys)
    if any(r not in mapping for r in _REQUIRED.get(layout, ())):
        return False
    images = any(_has_image(i) for i in items)
    if layout == LIST:
        # 목록은 사진을 그리지 않는다
        return not images
    if layout == GALLERY and not all(_has_image(i) for i in items):
        return False
    if layout in (CARDS, LIST, TEAM):
        # 옮길 곳 없는 글자 칸은 설명 끝에 붙인다 — 사진만 못 옮긴다
        return not (images and "image_url" not in mapping)
    return not _extra_keys(keys, mapping)


def list_candidates(default: str, keys: set[str], items: list[dict]) -> list[str]:
    """기본 디자인 + 항목을 잃지 않는 다른 공통 목록 (T-362, 전환 기획서 4.2)"""
    if default not in CHOICE_LAYOUTS:
        return [default]
    return [default] + [
        layout
        for layout in CHOICE_LAYOUTS
        if layout != default and _lossless(layout, keys, items)
    ]


def _extra_keys(keys: set[str], mapping: dict[str, str]) -> list[str]:
    """옮길 곳이 없는 항목 칸 — 설명 끝에 붙인다"""
    used = set(mapping.values())
    return sorted(
        k
        for k in keys
        if k not in used
        and k not in ITEM_SKIP
        and k not in VIDEO_KEYS
        and not ui_key(k)
    )


def _list_block(
    key: str,
    items: list[Any],
    sample: bool,
    normalized: bool,
    choose: str | None = None,
) -> tuple[Block | None, list[str]]:
    """목록 칸 하나 → 공통 반복 블록. (블록, 재현할 수 없는 칸)

    choose: 관리자가 고른 디자인 (T-362) — 후보에 있을 때만 따른다.
    """
    problems: list[str] = []
    if all(isinstance(v, str) for v in items):
        # 글자 목록 → 목록 블록 (실적 · 안내 문구) — 카드로도 그릴 수 있다
        rows = [{"title": v} for v in items if v.strip()]
        if not rows:
            return None, problems
        layout = choose if choose in (LIST, CARDS) else LIST
        return (
            Block(layout, {"items": (rows, sample)}, candidates=[LIST, CARDS]),
            problems,
        )
    flat: list[dict[str, Any]] = []
    for raw in items:
        if not isinstance(raw, dict):
            continue
        item, stuck = _flat_item(raw)
        if stuck:
            problems.append(key)
        if any(not _blank(item.get(k)) for k in VIDEO_KEYS):
            problems.append(key)
        flat.append(item)
    if not flat:
        return None, problems
    keys: set[str] = set().union(*(set(i) for i in flat))
    default = _item_layout(keys)
    if default == TABLE:
        return _table_block(key, flat, keys, sample), problems
    candidates = list_candidates(default, keys, flat)
    layout = choose if choose in candidates else default
    mapping = _item_map(layout, keys)
    extras = _extra_keys(keys, mapping) if layout in (CARDS, LIST, TEAM) else []
    target_desc = "description"
    rows = []
    for item in flat:
        row: dict[str, Any] = {}
        if item.get("id"):
            row["id"] = item["id"]
        for target, source in mapping.items():
            value = item.get(source)
            if not _blank(value):
                row[target] = _text(value) if not isinstance(value, bool) else value
        lines = [_text(item.get(k)) for k in extras if _text(item.get(k)).strip()]
        if lines:
            desc = row.get(target_desc, "")
            row[target_desc] = "\n".join([desc, *lines] if desc else lines)
        rows.append(row)
    block = Block(layout, {LIST_KEYS[layout]: (rows, sample)}, candidates=candidates)
    if not normalized and not extras:
        block.items = (LIST_KEYS[layout], key, mapping)
    return block, problems


def _table_block(
    key: str, items: list[dict[str, Any]], keys: set[str], sample: bool
) -> Block:
    """가격 · 이름표 · 값 목록 → 표. 열은 원본 칸 순서, 6열까지"""
    order: list[str] = []
    for item in items:
        for k in item:
            if (
                k not in order
                and k not in ITEM_SKIP
                and not ui_key(k)
                and not k.endswith(_URL_SUFFIX)
                and not k.endswith("_it")
            ):
                order.append(k)
    columns = order[:TABLE_COLUMNS]
    rows = []
    for item in items:
        row: dict[str, Any] = {}
        if item.get("id"):
            row["id"] = item["id"]
        for i, k in enumerate(columns, start=1):
            if not _blank(item.get(k)):
                row[f"c{i}"] = _text(item.get(k))
        if row.get("c1") or any(row.get(f"c{i}") for i in range(2, len(columns) + 1)):
            rows.append(row)
    header = [
        {"id": f"c{i}", "label": TABLE_LABELS.get(k, k)}
        for i, k in enumerate(columns, start=1)
    ]
    mapping = {f"c{i}": k for i, k in enumerate(columns, start=1)}
    block = Block(TABLE, {"columns": (header, sample), "rows": (rows, sample)})
    if len(order) <= TABLE_COLUMNS:
        block.items = ("rows", key, mapping)
    return block


def _special_lists(fields: dict[str, Value]) -> list[tuple[str, Block]]:
    """이름이 같은 공통 블록이 있는 목록 — 조직도(맨 위 + 부서) · 열 이름이 따로인 표"""
    out: list[tuple[str, Block]] = []
    branches = fields.get("branches")
    if branches is not None and isinstance(branches.value, list) and branches.value:
        block = Block(ORG)
        for key in ORG_ROOT_KEYS:
            found = fields.get(key)
            if found is not None and isinstance(found.value, str):
                block.settings[key] = (found.value, found.sample)
                block.scalars[key] = key
        rows = []
        for item in branches.value:
            if isinstance(item, dict):
                row = {k: item[k] for k in ("id", "title", "text") if item.get(k)}
                if item.get("highlight"):
                    row["highlight"] = item["highlight"]
                rows.append(row)
        block.settings["branches"] = (rows, branches.sample)
        block.items = ("branches", "branches", {"title": "title", "text": "text"})
        out.append(("branches", block))
    columns, rows_value = fields.get("columns"), fields.get("rows")
    if (
        columns is not None
        and rows_value is not None
        and isinstance(columns.value, list)
        and all(isinstance(c, str) for c in columns.value)
        and isinstance(rows_value.value, list)
        and rows_value.value
    ):
        # 다이나 사양 표 — 열 이름 글자 목록 + 행 {title, c1, c2 …}: 첫 열이 title
        keys = ["title", *(f"c{i}" for i in range(1, TABLE_COLUMNS))]
        names = list(columns.value)[:TABLE_COLUMNS]
        header = [
            {"id": f"c{i}", "label": label} for i, label in enumerate(names, start=1)
        ]
        table_rows = []
        for item in rows_value.value:
            if not isinstance(item, dict):
                continue
            row = {
                f"c{i}": _text(item.get(src))
                for i, src in enumerate(keys[: len(names)], start=1)
                if not _blank(item.get(src))
            }
            if item.get("id"):
                row["id"] = item["id"]
            table_rows.append(row)
        block = Block(
            TABLE,
            {
                "columns": (header, columns.sample),
                "rows": (table_rows, rows_value.sample),
            },
        )
        block.items = (
            "rows",
            "rows",
            {f"c{i}": src for i, src in enumerate(keys[: len(names)], start=1)},
        )
        out.append(("rows", block))
    return out


# ── 칸 모음 → 공통 블록 ─────────────────────────────────────────────────


class _Taker:
    """칸을 한 번씩만 쓴다"""

    def __init__(self, fields: dict[str, Value]) -> None:
        self.fields = fields
        self.used: set[str] = set()

    def text(self, keys: tuple[str, ...]) -> tuple[str, Value] | None:
        for key in keys:
            found = self.fields.get(key)
            if key in self.used or found is None:
                continue
            if isinstance(found.value, str) and found.value.strip():
                self.used.add(key)
                return key, found
        return None


def _put(
    block: Block, target: str, taken: tuple[str, Value] | None, *, simple: bool = True
) -> None:
    if taken is None:
        return
    key, value = taken
    block.settings[target] = (value.value, value.sample)
    if simple:
        block.scalars[target] = key


def convert(
    section_type: str, fields: dict[str, Value], choose: str | None = None
) -> Conversion:
    """한 블록의 칸 → 공통 블록 목록 (원래 순서).

    choose: 첫 목록 블록에 관리자가 고른 디자인 (T-362) — 후보에 없으면 기본값.
    """
    take = _Taker(fields)
    problems: list[str] = []

    def problem(key: str) -> None:
        if key not in problems:
            problems.append(key)

    # 동영상 · 알 수 없는 묶음 칸
    for key, value in fields.items():
        if key in VIDEO_KEYS and not _blank(value.value):
            problem(key)
            take.used.add(key)
        elif isinstance(value.value, dict) and not _blank(value.value):
            problem(key)
            take.used.add(key)

    # 제목 — 작은 제목 · 제목(강조 글 붙여) · 부제목
    eyebrow = take.text(EYEBROW_KEYS)
    title = take.text(TITLE_KEYS)
    extra_title = [take.text((k,)) for k in TITLE_EXTRA_KEYS]
    title_parts = [t for t in extra_title if t is not None]
    if title is not None and title_parts:
        joined = " ".join([title[1].value, *(t[1].value for t in title_parts)])
        title = (
            title[0],
            Value(joined, title[1].sample and all(t[1].sample for t in title_parts)),
        )
    elif title is None and title_parts:
        title = title_parts[0]
        title_parts = []
    subtitle = take.text(SUBTITLE_KEYS)
    head: dict[str, Any] = {"eyebrow": eyebrow, "title": title, "subtitle": subtitle}
    head_simple = not title_parts

    image = take.text(IMAGE_KEYS)
    alt = take.text(ALT_KEYS) if image is not None else None
    body = take.text(BODY_KEYS)

    buttons: list[tuple[tuple[str, Value], tuple[str, Value]]] = []
    for label_key, url_key in BUTTON_PAIRS:
        label, url = fields.get(label_key), fields.get(url_key)
        if (
            label is not None
            and url is not None
            and isinstance(label.value, str)
            and isinstance(url.value, str)
            and label.value.strip()
            and _SAFE_LINK.match(url.value.strip())
        ):
            take.used |= {label_key, url_key}
            buttons.append(((label_key, label), (url_key, url)))
    buttons = buttons[:2]

    is_map = any(
        isinstance(fields.get(k, Value(None, True)).value, str)
        and not _blank(fields[k].value)
        for k in MAP_KEYS
    )

    # 목록 칸 — 원래 순서
    lists: list[Block] = []
    special = _special_lists(fields)
    for key, block in special:
        take.used.add(key)
        if key == "branches":
            take.used.update(ORG_ROOT_KEYS)
        if key == "rows":
            take.used.add("columns")
        lists.append(block)
    for key, value in fields.items():
        if key in take.used or ui_key(key) or not isinstance(value.value, list):
            continue
        if _blank(value.value):
            take.used.add(key)
            continue
        if key in ("items",) and section_type in ("NOTICE_LATEST", "BOARD"):
            take.used.add(key)  # 게시판 예시 글 — 게시판 기능이 그린다
            continue
        items, normalized = _normalize_list(key, value.value)
        first = not any(b.candidates for b in lists)
        made, list_problems = _list_block(
            key, items, value.sample, normalized, choose if first else None
        )
        take.used.add(key)
        for p in list_problems:
            problem(p)
        if made is not None:
            lists.append(made)

    # 남은 글자 칸 — 본문 끝에 문단으로
    leftovers: list[tuple[str, Value]] = []
    for key, value in fields.items():
        if key in take.used or ui_key(key) or key.endswith(_URL_SUFFIX):
            continue
        if is_map and key in (*MAP_KEYS, *MAP_DETAIL_KEYS, "phone"):
            continue
        if isinstance(value.value, str) and value.value.strip():
            take.used.add(key)
            leftovers.append((key, value))

    blocks: list[Block] = []

    def button_settings(block: Block) -> None:
        names = (("button_label", "button_url"), ("secondary_label", "secondary_url"))
        for (label, url), (label_key, url_key) in zip(buttons, names, strict=False):
            block.settings[label_key] = (label[1].value, label[1].sample)
            block.settings[url_key] = (url[1].value, url[1].sample)
            block.scalars[label_key] = label[0]
            block.scalars[url_key] = url[0]

    def with_heading(block: Block) -> None:
        nonlocal head
        for target in ("eyebrow", "title", "subtitle"):
            taken = head.get(target)
            if taken is None:
                continue
            simple = head_simple or target != "title"
            _put(block, target, taken, simple=simple)
        head = {}

    def body_text() -> tuple[str, bool, bool]:
        """(본문, 예시인가, 단순히 옮겼는가)"""
        parts = [body] if body is not None else []
        parts += leftovers
        text = "\n\n".join(v.value.strip() for _, v in parts if v.value.strip())
        sample = all(v.sample for _, v in parts)
        return text, sample, body is not None and not leftovers

    if is_map:
        block = Block(MAP)
        with_heading(block)
        for key in (*MAP_KEYS, "phone", "kakao_url", "naver_url"):
            found = fields.get(key)
            if found is not None and isinstance(found.value, str) and found.value:
                block.settings[key] = (found.value, found.sample)
                block.scalars[key] = key
                take.used.add(key)
        details = [
            fields[k]
            for k in MAP_DETAIL_KEYS
            if k in fields
            and isinstance(fields[k].value, str)
            and fields[k].value.strip()
        ]
        text, sample, _ = body_text()
        notes = [v.value.strip() for v in details] + ([text] if text else [])
        if notes:
            block.settings["description"] = (
                "\n".join(notes),
                sample and all(v.sample for v in details),
            )
        blocks.append(block)
        leftovers = []
        body = None
    elif image is not None or body is not None or leftovers:
        text, sample, simple = body_text()
        block = Block(MEDIA if image is not None else RICHTEXT)
        with_heading(block)
        _put(block, "image_url", image)
        _put(block, "image_alt", alt)
        if text:
            block.settings["body"] = (text, sample)
            if simple and body is not None:
                block.scalars["body"] = body[0]
        if block.layout == MEDIA:
            button_settings(block)
            buttons = []
        blocks.append(block)
    elif not lists and any(head.values()):
        block = Block(HEADING)
        with_heading(block)
        blocks.append(block)

    for i, list_block in enumerate(lists):
        if i == 0 and any(head.values()):
            with_heading(list_block)
        blocks.append(list_block)
    if buttons:
        block = Block(BUTTON)
        button_settings(block)
        blocks.append(block)

    edited_problems = [p for p in problems if p in fields and not fields[p].sample]
    # 다른 디자인을 고를 수 있는 첫 목록 — 기본 디자인은 후보 맨 앞 (T-362)
    choice = next((b for b in blocks if len(b.candidates) > 1), None)
    return Conversion(
        blocks,
        problems,
        edited_problems,
        choice=choice,
        default_layout=choice.candidates[0] if choice else None,
    )


# ── 원래 템플릿으로 돌아갈 때 — 사본에서 고친 글을 원본으로 ───────────────


def invert(
    block: Block, copy: dict[str, Value], source: dict[str, Value]
) -> dict[str, tuple[Any, str]]:
    """사본(copy)이 변환 결과(block)와 다르게 고쳐진 칸을 원본 칸 값으로.

    돌려주는 값 {원본 칸: (값, 형식 "STRING" | "JSON")} — 고객이 고친 칸(예시 아님)만.
    """
    out: dict[str, tuple[Any, str]] = {}
    for target, src in block.scalars.items():
        now = copy.get(target)
        if now is None or now.sample or not isinstance(now.value, str):
            continue
        before = block.settings.get(target, (None, True))[0]
        if now.value != before:
            out[src] = (now.value, "STRING")
    if block.items is not None:
        list_key, src_key, mapping = block.items
        now = copy.get(list_key)
        before = block.settings.get(list_key, (None, True))[0]
        original = source.get(src_key)
        if (
            now is not None
            and not now.sample
            and isinstance(now.value, list)
            and now.value != before
            and original is not None
            and isinstance(original.value, list)
        ):
            old_items = [i for i in original.value if isinstance(i, dict)]
            by_id = {str(i.get("id")): i for i in old_items if i.get("id")}
            rows = []
            for index, item in enumerate(now.value):
                if not isinstance(item, dict):
                    continue
                base = by_id.get(str(item.get("id"))) if item.get("id") else None
                if base is None and index < len(old_items) and not item.get("id"):
                    base = old_items[index]
                row = dict(base or {})
                for target, src in mapping.items():
                    if target in item:
                        row[src] = item[target]
                    else:
                        row.pop(src, None)
                rows.append(row)
            out[src_key] = (rows, "JSON")
    return out


def dumps(value: Any) -> tuple[str, str]:
    """칸 값 → (저장 글자, 형식)"""
    if isinstance(value, str):
        return value, "STRING"
    return json.dumps(value, ensure_ascii=False), "JSON"
