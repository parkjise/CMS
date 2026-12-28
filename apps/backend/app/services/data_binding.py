"""데이터 연결 (T-282, 계획서 V3-18 · 원본 PM-05 콘텐츠 연결 패널).

위젯(섹션) 하나를 '직접 입력' 대신 콘텐츠 유형 · 게시판의 실제 데이터로 그린다.
저장은 `sections.data_source`(T-266 에서 자리만 만든 JSON):

    {"mode": "content" | "manual",
     "source": {"kind": "content_type" | "board", "id": "<uuid>"},
     "category_id": "<uuid>" | None, "tag_id": "<uuid>" | None,   # 필터
     "sort": "...", "limit": 1~24, "empty_text": "...",
     "display": "CARD" | "LIST" | "GALLERY",   # 출력 방식 — 반복 카드 위젯만 (T-296)
     "mapping": {"<위젯 자리>": "<데이터 칸>"}}

- 직접 입력으로 돌려도 연결 설정은 남긴다(mode 만 manual) — 위젯 값(section_settings)은
  연결하는 동안에도 그대로라, 되돌리면 예전 값이 그대로 보인다.
- 필드 매핑은 자리의 종류(글자 · 사진 · 링크)에 맞는 칸만. 처음엔 이름으로 추천한다.
- 홈페이지(발행본 · 초안 캔버스 모두)는 서버가 연결 결과를 위젯 칸 값으로 바꿔
  내보낸다 — 위젯 컴포넌트는 그대로 그린다. 원본이 없거나 꺼져 있으면 직접 입력 값.
- 공개 데이터만: 콘텐츠는 공개(PUBLISHED), 게시판은 운영 중 · 누구나 읽기 · 비밀글 제외.
"""

import json
import re
from collections.abc import Callable
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.board import Board, BoardCategory
from app.models.content import (
    ContentBlock,
    ContentCategory,
    ContentTag,
    ContentType,
    ContentTypeField,
)
from app.models.section import Section, SectionSetting
from app.models.tenant import Tenant
from app.schemas.public_site import PublicSectionResponse, PublicSettingItem
from app.services import board as board_service
from app.services import board_field as field_service
from app.services import code_layout, content_reference, content_section
from app.services import feature as feature_service
from app.services.ai_content_category import body_text
from app.services.content_taxonomy import same_name
from app.services.locales import DEFAULT_LOCALE, locale_of_key

MODE_CONTENT = "content"
MODE_MANUAL = "manual"
SOURCE_CONTENT = "content_type"
SOURCE_BOARD = "board"

KIND_TEXT = "text"
KIND_IMAGE = "image"
KIND_LINK = "link"
KIND_FLAG = "flag"  # 예 · 아니오 — 강조 표시 같은 자리만 (T-347)
FLAG_TRUE = "true"
KIND_VIDEO = "video"  # 동영상 칸 — 영상 자리에만 (T-348)
# 자리 종류 → 넣을 수 있는 칸 종류 (주소는 글자 자리에도)
ACCEPTS: dict[str, frozenset[str]] = {
    KIND_TEXT: frozenset({KIND_TEXT, KIND_LINK}),
    KIND_IMAGE: frozenset({KIND_IMAGE}),
    KIND_LINK: frozenset({KIND_LINK}),
    KIND_FLAG: frozenset({KIND_FLAG}),
    KIND_VIDEO: frozenset({KIND_VIDEO, KIND_LINK}),
}
KIND_LABELS = {
    KIND_TEXT: "글자",
    KIND_IMAGE: "사진",
    KIND_LINK: "링크",
    KIND_FLAG: "예 · 아니오",
    KIND_VIDEO: "동영상",
}

LIMIT_MIN = 1
LIMIT_MAX = content_section.COUNT_MAX
DEFAULT_LIMIT = content_section.DEFAULT_COUNT
EMPTY_TEXT_MAX = content_section.EMPTY_TEXT_MAX
PREVIEW_COUNT = 3
TEXT_MAX = 2000
CONTENT_SORTS = ("order", "latest", "title")
BOARD_SORTS = ("latest", "oldest", "board")
# 게시판 글 주소 — 홈페이지가 그 사이트 주소 규칙으로 바꾼다
POST_LINK_PREFIX = "post:"
POST_URL_FIELD = "url"
MSG_POST_URL = "글 주소는 링크 자리에만 넣을 수 있어요."

MSG_UNSUPPORTED = "이 위젯은 데이터 연결을 쓸 수 없어요."
MSG_MODE = "데이터 입력 방식을 다시 골라 주세요."
MSG_SOURCE = "연결할 데이터를 골라 주세요."
MSG_SOURCE_MISSING = "연결할 데이터를 찾을 수 없어요. 다시 골라 주세요."
MSG_SOURCE_INACTIVE = "꺼 두거나 운영을 멈춘 데이터예요. 켠 뒤 연결해 주세요."
MSG_BOARD_MEMBER = "회원만 읽는 게시판은 홈페이지 위젯에 연결할 수 없어요."
MSG_CONTENT_OFF = "콘텐츠 관리가 켜져 있지 않아요."
MSG_CATEGORY = "고른 데이터의 카테고리가 아닙니다. 다시 골라 주세요."
MSG_TAG = "태그를 찾을 수 없습니다. 다시 골라 주세요."
MSG_SORT = "정렬을 다시 골라 주세요."
MSG_DISPLAY = "출력 방식을 다시 골라 주세요."
MSG_LIMIT = f"개수는 {LIMIT_MIN}~{LIMIT_MAX}개로 정해 주세요."
MSG_EMPTY_TEXT = f"빈 결과 문구는 {EMPTY_TEXT_MAX}자 이하로 적어 주세요."
MSG_SLOT = "이 위젯에 없는 자리예요. 화면을 새로 고쳐 주세요."
MSG_FIELD = "연결할 데이터에 없는 칸이에요. 다시 골라 주세요."
MSG_REQUIRED = "'{label}' 자리에 넣을 칸을 골라 주세요."
MSG_LOOP = (
    "이 연결은 화면이 자기 자신을 다시 보여 주는 고리를 만들어요. "
    "다른 데이터를 골라 주세요."
)
MSG_NOT_CONNECTED = "데이터를 연결한 위젯이 아니에요."
MSG_DETACH_UNAVAILABLE = (
    "지금은 연결한 데이터를 읽을 수 없어 복사할 수 없어요. 직접 입력으로 돌려 주세요."
)

_UUID = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")


@dataclass(frozen=True)
class Slot:
    key: str
    label: str
    kind: str
    required: bool = False
    # 줄바꿈을 살리는 자리 — 약력처럼 '줄마다 한 항목'인 칸 (T-349 · T-353)
    lines: bool = False
    # 문단을 살리는 자리 — 문단 사이를 빈 줄로 (인사말 본문, T-367)
    paras: bool = False


@dataclass(frozen=True)
class Widget:
    """setting_key 가 있으면 반복(항목마다 한 줄 — JSON 목록), 없으면 첫 항목 하나.

    displays 는 고를 수 있는 출력 방식(첫 값이 기본) — 비면 위젯 모양 그대로
    (T-296, PM-05).
    """

    label: str
    slots: tuple[Slot, ...]
    setting_key: str | None = None
    displays: tuple[str, ...] = ()
    # 반복 위젯 개수 상한 — 코드형 템플릿 블록은 디자인에 맞는 만큼 (T-309)
    max_limit: int = LIMIT_MAX
    # 목록 안 목록 블록 (T-347) — 연결 결과(항목마다 한 줄)를 블록 칸 값(JSON 글자)으로
    # 묶는다. 둘째 인자는 지금 직접 입력 값(아이콘처럼 데이터에 없는 것을 이어 쓴다).
    # 없으면 setting_key 하나에 항목 목록 그대로
    shape: Callable[[list[dict[str, str]], dict[str, str]], dict[str, str]] | None = (
        None
    )
    # shape 가 setting_key 말고도 채우는 칸 — 연결 중 잠그는 칸
    extra_keys: tuple[str, ...] = ()
    # [지금 내용으로 콘텐츠 만들고 연결] — 이 시작용 유형으로 만든다 (T-367)
    starter_preset: str | None = None

    @property
    def repeat(self) -> bool:
        return self.setting_key is not None


WIDGETS: dict[str, Widget] = {
    "CARD_GRID": Widget(
        "카드 그리드",
        (
            Slot("title", "카드 제목", KIND_TEXT, required=True),
            Slot("description", "설명", KIND_TEXT),
            Slot("image_url", "사진", KIND_IMAGE),
            Slot("image_alt", "사진 설명", KIND_TEXT),
            Slot("link_url", "링크", KIND_LINK),
        ),
        setting_key="cards",
        displays=("CARD", "LIST", "GALLERY"),
    ),
    "FAQ": Widget(
        "자주 묻는 질문",
        (
            Slot("question", "질문", KIND_TEXT, required=True),
            Slot("answer", "답변", KIND_TEXT, required=True),
        ),
        setting_key="faq_items",
    ),
    "TEXT": Widget(
        "텍스트",
        (
            Slot("section_title", "제목", KIND_TEXT),
            Slot("body", "본문", KIND_TEXT, required=True),
        ),
    ),
}

# 코드형 템플릿 블록 (T-309, 페이지 · 콘텐츠 기획서 PM-05 · G-10)
# (템플릿 코드, 섹션 종류, 배치 layout) → 위젯. 자리 key 는 템플릿 목록 칸 이름 그대로라
# 서버가 연결 결과를 그 목록 칸(JSON)에 넣으면 템플릿 화면은 고치지 않아도 된다.
# 출력 방식은 템플릿 디자인이 정해져 있어 없다.
_PHOTO = Slot("image_url", "사진", KIND_IMAGE)
_DESC = Slot("description", "설명", KIND_TEXT)
_PRICE = Slot("price", "가격", KIND_TEXT)
_NAME = Slot("name", "이름", KIND_TEXT, required=True)
_NAME_IT = Slot("name_it", "이탈리아어 이름", KIND_TEXT)
_TITLE = Slot("title", "제목", KIND_TEXT, required=True)
_LINK = Slot("link_url", "링크", KIND_LINK)
DYNA = "TPL_DYNA"
OLIVA = "TPL_OLIVA"
LUMA = "TPL_LUMA"
_DISHES = Widget("대표 메뉴", (_PHOTO, _NAME_IT, _NAME, _PRICE, _DESC), "dishes", (), 6)

# ── 목록 안 목록 블록 (T-347) ──
HISTORY_MAX = 60  # 연혁은 사건이 많다 — 연도 · 월로 묶어 한 블록
HISTORY_RANGE_YEARS = 4  # 위쪽 구간 탭 — 가장 이른 해부터 4년씩
PARTNER_GROUP_OTHER = "기타"
PARTNER_ICON = "ri-building-line"


def _int(raw: str | None) -> int | None:
    try:
        return int(float(str(raw or "").replace(",", "").strip()))
    except ValueError:
        return None


def _json_list(raw: str | None) -> list[Any]:
    try:
        value = json.loads(raw or "[]")
    except ValueError:
        return []
    return value if isinstance(value, list) else []


def history_shape(
    items: list[dict[str, str]], _current: dict[str, str]
) -> dict[str, str]:
    """연혁 — 항목(사건) 한 줄씩 → 연도(최근부터) · 월(최근부터) · 사건(데이터 순).

    연도 사진은 그 해 첫 사진. 월이 없으면 0(화면은 월 글자 없이). 연도 · 내용이
    없는 항목은 뺀다. 구간 탭은 가장 이른 해부터 4년씩, 마지막 구간은 가장 최근 해까지.
    """
    years: dict[int, dict[str, Any]] = {}
    for item in items:
        year, text = _int(item.get("year")), (item.get("event") or "").strip()
        if year is None or not text:
            continue
        entry = years.setdefault(year, {"image_url": "", "months": {}})
        if not entry["image_url"]:
            entry["image_url"] = item.get("image_url") or ""
        month = _int(item.get("month"))
        month = month if month is not None and 1 <= month <= 12 else 0
        entry["months"].setdefault(month, []).append(
            {"text": text, "highlight": item.get("highlight") == FLAG_TRUE}
        )
    shaped = []
    for year in sorted(years, reverse=True):
        entry = years[year]
        row: dict[str, Any] = {"year": year}
        if entry["image_url"]:
            row["image_url"] = entry["image_url"]
        row["months"] = [
            {"month": month, "events": events}
            for month, events in sorted(entry["months"].items(), reverse=True)
        ]
        shaped.append(row)
    ranges = []
    if years:
        start, last = min(years), max(years)
        while start <= last:
            end = min(start + HISTORY_RANGE_YEARS - 1, last)
            ranges.append({"from": start, "to": end})
            start += HISTORY_RANGE_YEARS
        ranges.reverse()
    return {
        "years": json.dumps(shaped, ensure_ascii=False),
        "ranges": json.dumps(ranges, ensure_ascii=False),
    }


def partner_shape(
    items: list[dict[str, str]], current: dict[str, str]
) -> dict[str, str]:
    """고객사 · 파트너 — 묶음(카테고리) 처음 나온 순서, 묶음 없으면 '기타'.

    묶음 아이콘은 데이터에 없다 — 직접 입력해 둔 같은 이름 묶음의 아이콘, 없으면 기본.
    """
    icons = {
        str(g.get("title") or ""): g.get("icon_class")
        for g in _json_list(current.get("groups"))
        if isinstance(g, dict)
    }
    groups: dict[str, list[dict[str, str]]] = {}
    for item in items:
        name = (item.get("name") or "").strip()
        if not name:
            continue
        partner = {"name": name}
        if item.get("logo_url"):
            partner["logo_url"] = item["logo_url"]
        title = (item.get("group") or "").strip() or PARTNER_GROUP_OTHER
        groups.setdefault(title, []).append(partner)
    shaped = [
        {"icon_class": icons.get(title) or PARTNER_ICON, "title": title, "partners": p}
        for title, p in groups.items()
    ]
    return {"groups": json.dumps(shaped, ensure_ascii=False)}


# ── 다이나 인증 · 실적 · 영상 · 사업장 (T-348) ──
BADGE_ICON = "ri-award-line"
VIDEO_MAX = 12
_YOUTUBE_ID = re.compile(
    r"^https?://(?:www\.|m\.)?(?:youtube\.com/(?:watch\?(?:\S*&)?v=|shorts/|embed/)"
    r"|youtu\.be/)([A-Za-z0-9_-]{6,20})"
)
# 사업장 줄 — 자리 → 화면 줄 이름. 첫 거점의 주소 · 대표전화 · 주차 안내는
# 홈페이지 공통 정보가 있으면 그 값으로 (화면 withCommon)
LOCATION_LINES = (
    ("address", "주소"),
    ("phone", "대표전화"),
    ("transit", "교통"),
    ("parking", "주차 안내"),
)


def badge_shape(items: list[dict[str, str]], current: dict[str, str]) -> dict[str, str]:
    """인증 · 특허 — 아이콘은 데이터에 없다: 직접 입력해 둔 같은 이름 배지의 아이콘,
    없으면 같은 순서 배지의 아이콘, 그것도 없으면 기본."""
    old = [b for b in _json_list(current.get("badges")) if isinstance(b, dict)]
    by_title = {str(b.get("title") or ""): b.get("icon_class") for b in old}
    shaped = []
    for i, item in enumerate(items):
        title = (item.get("title") or "").strip()
        if not title:
            continue
        icon = by_title.get(title) or (old[i].get("icon_class") if i < len(old) else "")
        badge = {"icon_class": icon or BADGE_ICON, "title": title}
        for key in ("tag", "text", "issuer"):
            if item.get(key):
                badge[key] = item[key]
        shaped.append(badge)
    return {"badges": json.dumps(shaped, ensure_ascii=False)}


def reference_shape(
    items: list[dict[str, str]], _current: dict[str, str]
) -> dict[str, str]:
    """주요 실적 레퍼런스 — 글자 목록 (분야 비중 칸은 직접 입력 그대로)."""
    refs = [t for t in ((i.get("title") or "").strip() for i in items) if t]
    return {"references": json.dumps(refs, ensure_ascii=False)}


def youtube_id(url: str) -> str:
    match = _YOUTUBE_ID.match((url or "").strip())
    return match.group(1) if match else ""


def video_shape(
    items: list[dict[str, str]], _current: dict[str, str]
) -> dict[str, str]:
    """영상 목록 — 유튜브 주소에서 영상 번호를 꺼낸다. 블록이 유튜브만 재생하므로
    다른 주소(비메오 · mp4)는 뺀다. 썸네일은 화면이 유튜브에서 받는다."""
    shaped = []
    for item in items:
        video_id, title = youtube_id(item.get("video_url", "")), item.get("title")
        if not video_id or not title:
            continue
        video = {"video_id": video_id, "title": title}
        if item.get("duration"):
            video["duration"] = item["duration"]
        shaped.append(video)
    return {"videos": json.dumps(shaped, ensure_ascii=False)}


def location_shape(
    items: list[dict[str, str]], _current: dict[str, str]
) -> dict[str, str]:
    """사업장 — 주소 · 전화 · 교통 · 주차 자리를 화면 줄(label · value)로."""
    shaped = []
    for item in items:
        title = (item.get("title") or "").strip()
        if not title:
            continue
        site: dict[str, Any] = {"title": title}
        for key in ("tag", "description", "kakao_url", "naver_url"):
            if item.get(key):
                site[key] = item[key]
        site["lines"] = [
            {"label": label, "value": item[key]}
            for key, label in LOCATION_LINES
            if item.get(key)
        ]
        shaped.append(site)
    return {"sites": json.dumps(shaped, ensure_ascii=False)}


# ── 다이나 사진 카드 · 채용 보강 (T-353) ──
CARD_PAIR_KEYS = ("specs", "story")  # 줄마다 '이름: 값' → [{label, value}]
_PAIR_SEP = re.compile(r"\s*[:：]\s*")


def label_pairs(raw: str) -> list[dict[str, str]]:
    """줄마다 '이름: 값' — 쌍점이 없는 줄은 이름 없이 값만."""
    pairs = []
    for line in (raw or "").splitlines():
        line = line.strip()
        if not line:
            continue
        parts = _PAIR_SEP.split(line, maxsplit=1)
        if len(parts) == 2 and parts[0]:
            pairs.append({"label": parts[0], "value": parts[1]})
        else:
            pairs.append({"label": "", "value": line})
    return pairs


def card_shape(items: list[dict[str, str]], _current: dict[str, str]) -> dict[str, str]:
    """사진 카드 — 빈 칸은 빼고(화면이 없는 칸을 숨긴다), 사양 · 사례는 줄 → 목록."""
    cards = []
    for item in items:
        card: dict[str, Any] = {}
        for key, value in item.items():
            if not value:
                continue
            card[key] = label_pairs(value) if key in CARD_PAIR_KEYS else value
        if card.get("title"):
            cards.append(card)
    return {"cards": json.dumps(cards, ensure_ascii=False)}


def _tags(raw: str) -> list[str]:
    return [t.strip() for t in re.split(r"[,，\n]", raw or "") if t.strip()]


def job_shape(items: list[dict[str, str]], _current: dict[str, str]) -> dict[str, str]:
    """채용 공고 — 꼬리표는 쉼표 · 줄로 나눈 목록, 빈 칸은 뺀다."""
    jobs = []
    for item in items:
        if not item.get("title"):
            continue
        job: dict[str, Any] = {k: v for k, v in item.items() if v and k != "tags"}
        if _tags(item.get("tags", "")):
            job["tags"] = _tags(item["tags"])
        jobs.append(job)
    return {"jobs": json.dumps(jobs, ensure_ascii=False)}


# 샘플에서 빠졌지만 이미 넣은 사업체 블록의 연결을 지키려고 남긴 배치 (T-314)
LEGACY_CODE_LAYOUTS: frozenset[tuple[str, str, str | None]] = frozenset(
    {
        (DYNA, "CONTENT_BLOCK", "area-rows"),
        (DYNA, "CONTENT_BLOCK", "photo-gallery"),
        (DYNA, "CONTENT_BLOCK", "criteria-cards"),
    }
)
CODE_WIDGETS: dict[tuple[str, str, str | None], Widget] = {
    (DYNA, "SERVICES", None): Widget(
        "서비스 카드",
        (_PHOTO, Slot("eyebrow", "소제목", KIND_TEXT), _TITLE, _DESC, _LINK),
        "cards",
        (),
        8,
    ),
    (DYNA, "CONTENT_BLOCK", "area-rows"): Widget(
        "영역 소개", (_PHOTO, _TITLE, _DESC, _LINK), "rows", (), 6
    ),
    (DYNA, "CONTENT_BLOCK", "photo-gallery"): Widget(
        "사진 모음",
        (
            Slot("image_url", "사진", KIND_IMAGE, required=True),
            Slot("alt", "사진 설명", KIND_TEXT),
        ),
        "photos",
        (),
        12,
    ),
    (DYNA, "CONTENT_BLOCK", "criteria-cards"): Widget(
        "기준 카드", (_PHOTO, _TITLE, Slot("text", "글", KIND_TEXT)), "cards", (), 6
    ),
    # 기업형 회사 블록 (T-314e) — 목록 칸을 그대로 채운다. 위 area-rows ·
    # photo-gallery · criteria-cards 는 샘플에서 빠졌지만 이미 넣은 사업체를 위해
    # 남긴다 (LEGACY_CODE_LAYOUTS)
    # 제품 사양 · 프로젝트 사례 · 뉴스 날짜까지 (T-353) — 화면은 있는 칸만 그린다
    # 대표 인사말 (T-367) — 콘텐츠 한 개를 블록 칸에 그대로
    (DYNA, "CONTENT_BLOCK", "corp-greeting"): Widget(
        "대표 인사말",
        (
            Slot("image_url", "대표 사진", KIND_IMAGE),
            Slot("image_caption", "사진 위 작은 글", KIND_TEXT),
            Slot("image_name", "사진 위 이름", KIND_TEXT),
            Slot("kicker", "작은 제목", KIND_TEXT),
            _TITLE,
            Slot("body", "본문", KIND_TEXT, paras=True),
            Slot("company", "회사명", KIND_TEXT),
            Slot("signer", "대표 이름", KIND_TEXT),
            Slot("signature", "서명 글자", KIND_TEXT),
        ),
        starter_preset="greeting",
    ),
    (DYNA, "CONTENT_BLOCK", "corp-cards"): Widget(
        "사진 카드",
        (
            _PHOTO,
            Slot("tag", "꼬리표", KIND_TEXT),
            _TITLE,
            _DESC,
            Slot("status", "상태 (사례)", KIND_TEXT),
            Slot("specs", "사양 (줄마다 '이름: 값')", KIND_TEXT, lines=True),
            Slot("story", "사례 (줄마다 '제목: 내용')", KIND_TEXT, lines=True),
            Slot("meta_left", "아래 왼쪽 (날짜)", KIND_TEXT),
            Slot("meta_right", "아래 오른쪽 (출처)", KIND_TEXT),
            Slot("link_label", "버튼 글자", KIND_TEXT),
            _LINK,
            Slot("link2_label", "두 번째 버튼 글자", KIND_TEXT),
            Slot("link2_url", "두 번째 링크", KIND_LINK),
        ),
        "cards",
        (),
        12,
        card_shape,
    ),
    (DYNA, "CONTENT_BLOCK", "corp-faq"): Widget(
        "자주 묻는 질문",
        (
            Slot("question", "질문", KIND_TEXT, required=True),
            Slot("answer", "답변", KIND_TEXT, required=True),
        ),
        "faqs",
        (),
        20,
    ),
    (DYNA, "CONTENT_BLOCK", "corp-downloads"): Widget(
        "자료실 목록",
        (
            Slot("tag", "분류", KIND_TEXT),
            _TITLE,
            Slot("text", "설명", KIND_TEXT),
            Slot("file_url", "파일 주소", KIND_LINK),
        ),
        "files",
        (),
        20,
    ),
    (DYNA, "CONTENT_BLOCK", "corp-jobs"): Widget(
        "채용 공고",
        (
            Slot("tags", "꼬리표 (쉼표로)", KIND_TEXT),
            _TITLE,
            Slot("text", "설명", KIND_TEXT),
            Slot("apply_label", "버튼 글자", KIND_TEXT),
            Slot("apply_url", "지원 링크", KIND_LINK),
        ),
        "jobs",
        (),
        12,
        job_shape,
    ),
    # 목록 안 목록 (T-347)
    (DYNA, "HISTORY_TIMELINE", None): Widget(
        "연혁",
        (
            Slot("year", "연도", KIND_TEXT, required=True),
            Slot("month", "월", KIND_TEXT),
            Slot("event", "내용", KIND_TEXT, required=True),
            Slot("highlight", "강조", KIND_FLAG),
            Slot("image_url", "연도 사진", KIND_IMAGE),
        ),
        "years",
        (),
        HISTORY_MAX,
        history_shape,
        ("ranges",),
    ),
    (DYNA, "CONTENT_BLOCK", "corp-partners"): Widget(
        "고객사 · 파트너",
        (
            Slot("name", "회사 이름", KIND_TEXT, required=True),
            Slot("logo_url", "로고", KIND_IMAGE),
            Slot("group", "묶음", KIND_TEXT),
        ),
        "groups",
        (),
        LIMIT_MAX,
        partner_shape,
    ),
    # 인증 · 실적 · 영상 · 사업장 (T-348)
    (DYNA, "CONTENT_BLOCK", "corp-badges"): Widget(
        "인증 · 특허",
        (
            Slot("tag", "꼬리표", KIND_TEXT),
            Slot("title", "이름", KIND_TEXT, required=True),
            Slot("text", "설명", KIND_TEXT),
            Slot("issuer", "발급처", KIND_TEXT),
        ),
        "badges",
        (),
        12,
        badge_shape,
    ),
    (DYNA, "CONTENT_BLOCK", "corp-mix"): Widget(
        "주요 실적 레퍼런스",
        (Slot("title", "실적", KIND_TEXT, required=True),),
        "references",
        (),
        12,
        reference_shape,
    ),
    (DYNA, "VIDEO_PLAYLIST", None): Widget(
        "영상 목록",
        (
            Slot("video_url", "유튜브 주소", KIND_VIDEO, required=True),
            _TITLE,
            Slot("duration", "재생 시간", KIND_TEXT),
        ),
        "videos",
        (),
        VIDEO_MAX,
        video_shape,
    ),
    (DYNA, "CONTENT_BLOCK", "corp-location"): Widget(
        "사업장",
        (
            Slot("tag", "꼬리표", KIND_TEXT),
            Slot("title", "사업장 이름", KIND_TEXT, required=True),
            Slot("description", "설명", KIND_TEXT),
            Slot("address", "주소", KIND_TEXT),
            Slot("phone", "대표전화", KIND_TEXT),
            Slot("transit", "교통", KIND_TEXT),
            Slot("parking", "주차 안내", KIND_TEXT),
            Slot("kakao_url", "카카오맵 링크", KIND_LINK),
            Slot("naver_url", "네이버지도 링크", KIND_LINK),
        ),
        "sites",
        (),
        6,
        location_shape,
    ),
    (OLIVA, "CONTENT_BLOCK", "menu-showcase"): _DISHES,
    (OLIVA, "CONTENT_BLOCK", "menu-signature"): _DISHES,
    (OLIVA, "CONTENT_BLOCK", "menu-carte"): Widget(
        "메뉴판",
        (
            Slot("group_it", "분류 (이탈리아어)", KIND_TEXT),
            Slot("group", "분류", KIND_TEXT),
            Slot("group_desc", "분류 설명", KIND_TEXT),
            _NAME,
            _PRICE,
            _DESC,
        ),
        "carte_items",
        (),
        24,
    ),
    (OLIVA, "CONTENT_BLOCK", "drink-list"): Widget(
        "음료 목록", (_NAME, _PRICE, _DESC), "drinks", (), 12
    ),
    (OLIVA, "CONTENT_BLOCK", "wine-selection"): Widget(
        "와인",
        (Slot("name_it", "이름", KIND_TEXT, required=True), _DESC, _PRICE),
        "wines",
        (),
        6,
    ),
    # 루마 의료진 · 진료 과목 · 문답 (T-349) — 목록 칸 그대로
    (LUMA, "CONTENT_BLOCK", "doctors"): Widget(
        "의료진",
        (
            _PHOTO,
            Slot("role", "직책", KIND_TEXT),
            _NAME,
            Slot("field", "전문 분야", KIND_TEXT),
            Slot("career", "약력 (줄마다)", KIND_TEXT, lines=True),
            Slot("days", "진료 일정", KIND_TEXT),
        ),
        "doctors",
        (),
        6,
    ),
    (LUMA, "CONTENT_BLOCK", "doctor-profiles"): Widget(
        "의료진 소개",
        (
            _PHOTO,
            Slot("caption", "사진 위 글", KIND_TEXT),
            Slot("role", "직책", KIND_TEXT),
            _NAME,
            Slot("suffix", "호칭", KIND_TEXT),
            Slot("quote", "인사말", KIND_TEXT, lines=True),
            _DESC,
            Slot("career_title", "약력 제목", KIND_TEXT),
            Slot("career", "약력 (줄마다)", KIND_TEXT, lines=True),
            Slot("fields", "진료 분야 (쉼표로)", KIND_TEXT),
        ),
        "profiles",
        (),
        12,
    ),
    (LUMA, "CONTENT_BLOCK", "treatments"): Widget(
        "진료 과목",
        (
            _PHOTO,
            _NAME,
            Slot("en", "영문 이름", KIND_TEXT),
            Slot("desc", "설명", KIND_TEXT),
            Slot("url", "링크", KIND_LINK),
        ),
        "treatments",
        (),
        8,
    ),
    (LUMA, "CONTENT_BLOCK", "faq"): Widget(
        "자주 묻는 질문",
        (
            Slot("category", "분류", KIND_TEXT),
            Slot("question", "질문", KIND_TEXT, required=True),
            Slot("answer", "답변", KIND_TEXT, required=True),
        ),
        "faqs",
        (),
        12,
    ),
    (LUMA, "CONTENT_BLOCK", "faq-search"): Widget(
        "자주 묻는 질문 (검색)",
        (
            Slot("category", "분류", KIND_TEXT),
            Slot("question", "질문", KIND_TEXT, required=True),
            Slot("answer", "답변", KIND_TEXT, required=True),
        ),
        "faqs",
        (),
        60,
    ),
    (OLIVA, "CONTENT_BLOCK", "seat-cards"): Widget(
        "자리 소개",
        (_PHOTO, _TITLE, Slot("title_it", "이탈리아어 제목", KIND_TEXT), _DESC),
        "seats",
        (),
        4,
    ),
    (OLIVA, "CONTENT_BLOCK", "light-time"): Widget(
        "시간대 소개", (_PHOTO, _NAME_IT, _NAME, _DESC), "scenes", (), 4
    ),
    (OLIVA, "CONTENT_BLOCK", "photo-collection"): Widget(
        "공간 사진", (_PHOTO, _TITLE, _DESC), "space_photos", (), 9
    ),
    (OLIVA, "CONTENT_BLOCK", "story-moments"): Widget(
        "장면 소개",
        (
            _PHOTO,
            Slot("title_it", "제목", KIND_TEXT, required=True),
            Slot("meta", "소제목", KIND_TEXT),
            _DESC,
        ),
        "moments",
        (),
        4,
    ),
    (OLIVA, "CONTENT_BLOCK", "visit-faq"): Widget(
        "방문 문답",
        (
            Slot("question", "질문", KIND_TEXT, required=True),
            Slot("answer", "답변", KIND_TEXT, required=True),
        ),
        "faqs",
        (),
        12,
    ),
}
LAYOUT_KEY = "layout"

# 블록이 담는 콘텐츠 종류 — 템플릿을 바꿀 때 같은 종류 블록에 연결을 다시 잇는 기준
# (T-355, 전환 기획서 4.1). 종류가 같아도 사진 카드처럼 범용인 것은 같은 페이지끼리만
KIND_FAQ = "faq"
KIND_CARDS = "cards"
KIND_GALLERY = "gallery"
KIND_TEAM = "team"
KIND_MENU = "menu"
KIND_SCENES = "scenes"
KIND_HISTORY = "history"
KIND_PARTNERS = "partners"
KIND_BADGES = "badges"
KIND_REFERENCES = "references"
KIND_VIDEOS = "videos"
KIND_LOCATIONS = "locations"
KIND_DOWNLOADS = "downloads"
KIND_JOBS = "jobs"
KIND_GREETING = "greeting"  # 대표 인사말 — 한 항목 (T-367)
# 같은 페이지끼리만 잇는 종류 — 소식 게시판 카드가 진료 과목으로 가지 않게
SAME_PAGE_KINDS = frozenset({KIND_CARDS, KIND_GALLERY, KIND_SCENES})
CODE_WIDGET_KINDS: dict[tuple[str, str, str | None], str] = {
    (DYNA, "SERVICES", None): KIND_CARDS,
    (DYNA, "CONTENT_BLOCK", "area-rows"): KIND_CARDS,
    (DYNA, "CONTENT_BLOCK", "photo-gallery"): KIND_GALLERY,
    (DYNA, "CONTENT_BLOCK", "criteria-cards"): KIND_CARDS,
    (DYNA, "CONTENT_BLOCK", "corp-cards"): KIND_CARDS,
    (DYNA, "CONTENT_BLOCK", "corp-faq"): KIND_FAQ,
    (DYNA, "CONTENT_BLOCK", "corp-greeting"): KIND_GREETING,
    (DYNA, "CONTENT_BLOCK", "corp-downloads"): KIND_DOWNLOADS,
    (DYNA, "CONTENT_BLOCK", "corp-jobs"): KIND_JOBS,
    (DYNA, "HISTORY_TIMELINE", None): KIND_HISTORY,
    (DYNA, "CONTENT_BLOCK", "corp-partners"): KIND_PARTNERS,
    (DYNA, "CONTENT_BLOCK", "corp-badges"): KIND_BADGES,
    (DYNA, "CONTENT_BLOCK", "corp-mix"): KIND_REFERENCES,
    (DYNA, "VIDEO_PLAYLIST", None): KIND_VIDEOS,
    (DYNA, "CONTENT_BLOCK", "corp-location"): KIND_LOCATIONS,
    (OLIVA, "CONTENT_BLOCK", "menu-showcase"): KIND_MENU,
    (OLIVA, "CONTENT_BLOCK", "menu-signature"): KIND_MENU,
    (OLIVA, "CONTENT_BLOCK", "menu-carte"): KIND_MENU,
    (OLIVA, "CONTENT_BLOCK", "drink-list"): KIND_MENU,
    (OLIVA, "CONTENT_BLOCK", "wine-selection"): KIND_MENU,
    (LUMA, "CONTENT_BLOCK", "doctors"): KIND_TEAM,
    (LUMA, "CONTENT_BLOCK", "doctor-profiles"): KIND_TEAM,
    (LUMA, "CONTENT_BLOCK", "treatments"): KIND_CARDS,
    (LUMA, "CONTENT_BLOCK", "faq"): KIND_FAQ,
    (LUMA, "CONTENT_BLOCK", "faq-search"): KIND_FAQ,
    (OLIVA, "CONTENT_BLOCK", "seat-cards"): KIND_CARDS,
    (OLIVA, "CONTENT_BLOCK", "light-time"): KIND_SCENES,
    (OLIVA, "CONTENT_BLOCK", "photo-collection"): KIND_GALLERY,
    (OLIVA, "CONTENT_BLOCK", "story-moments"): KIND_SCENES,
    (OLIVA, "CONTENT_BLOCK", "visit-faq"): KIND_FAQ,
}
# 공통 블록 (T-357, 전환 기획서 4.3) — 어느 코드형 템플릿에서든 같은 위젯. 배치 이름은
# section_manage.COMMON_LAYOUTS · 홈페이지 templates/shared/common/layouts.ts 와 같다.
# 템플릿 블록처럼 디자인에 맞춘 상한을 두지 않고 연결 최대치까지 —
# 직접 넣은 항목은 자르지 않는다.
# 자리 이름은 지금 위젯과 같게 둬 다시 잇기(T-355)가 그대로 통한다
KIND_LIST = "list"
KIND_TABLE = "table"  # 표 · 가격 비교표 — 행마다 (T-358)
KIND_ORG = "org"  # 조직도 부서 (T-358)

# 공통 표 칸 — 열은 6개까지, 첫 칸은 줄 머리 (T-358)
TABLE_COLUMNS = 6
COMMON_WIDGETS: dict[str, Widget] = {
    "common-cards": Widget(
        "공통 카드",
        (
            _PHOTO,
            Slot("image_alt", "사진 설명", KIND_TEXT),
            Slot("tag", "꼬리표", KIND_TEXT),
            _TITLE,
            _DESC,
            Slot("link_label", "링크 글자", KIND_TEXT),
            _LINK,
        ),
        "items",
    ),
    "common-list": Widget(
        "공통 목록",
        (_TITLE, _DESC, Slot("link_label", "링크 글자", KIND_TEXT), _LINK),
        "items",
    ),
    "common-gallery": Widget(
        "공통 갤러리",
        (
            Slot("image_url", "사진", KIND_IMAGE, required=True),
            Slot("alt", "사진 설명", KIND_TEXT),
            Slot("caption", "사진 아래 글", KIND_TEXT),
        ),
        "photos",
    ),
    "common-timeline": Widget(
        "공통 타임라인",
        (
            Slot("year", "연도", KIND_TEXT, required=True),
            Slot("month", "월", KIND_TEXT),
            Slot("event", "내용", KIND_TEXT, required=True),
            Slot("highlight", "강조", KIND_FLAG),
        ),
        "events",
    ),
    # 사진과 글 — 한 항목 (T-367). 인사말처럼 한 번 나오는 글을 어느 템플릿에서든
    "common-media": Widget(
        "공통 사진과 글",
        (
            _PHOTO,
            Slot("image_alt", "사진 설명", KIND_TEXT),
            Slot("eyebrow", "작은 제목", KIND_TEXT),
            _TITLE,
            Slot("subtitle", "부제목", KIND_TEXT),
            Slot("body", "본문", KIND_TEXT, paras=True),
            Slot("company", "회사명", KIND_TEXT),
            Slot("signer", "이름", KIND_TEXT),
        ),
    ),
    # 표 · 조직도 · 직원 소개 (T-358) — 행 · 계층을 그대로 그리는 반복 블록
    "common-table": Widget(
        "공통 표",
        tuple(
            Slot(f"c{i}", f"{i}번 칸", KIND_TEXT, required=i == 1)
            for i in range(1, TABLE_COLUMNS + 1)
        ),
        "rows",
    ),
    "common-org": Widget(
        "공통 조직도 부서",
        (_TITLE, Slot("text", "설명", KIND_TEXT)),
        "branches",
    ),
    "common-team": Widget(
        "공통 직원 소개",
        (
            _PHOTO,
            Slot("image_alt", "사진 설명", KIND_TEXT),
            Slot("role", "직책", KIND_TEXT),
            _NAME,
            Slot("field", "전문 분야", KIND_TEXT),
            _DESC,
        ),
        "members",
    ),
    "common-faq": Widget(
        "공통 문답",
        (
            Slot("question", "질문", KIND_TEXT, required=True),
            Slot("answer", "답변", KIND_TEXT, required=True),
        ),
        "faqs",
    ),
}
COMMON_WIDGET_KINDS: dict[str, str] = {
    "common-cards": KIND_CARDS,
    "common-list": KIND_LIST,
    "common-gallery": KIND_GALLERY,
    "common-timeline": KIND_HISTORY,
    "common-faq": KIND_FAQ,
    "common-media": KIND_GREETING,
    "common-table": KIND_TABLE,
    "common-org": KIND_ORG,
    "common-team": KIND_TEAM,
}
COMMON_TEMPLATE = "COMMON"


def _common_layout(section_type: str, layout: str | None) -> str | None:
    if section_type == "CONTENT_BLOCK" and layout in COMMON_WIDGETS:
        return layout
    return None


# 이름이 다른 같은 성격 자리 — 연결을 다시 이을 때 짝 (T-355)
SLOT_ALIASES: tuple[frozenset[str], ...] = (
    frozenset({"title", "name", "name_it", "title_it"}),
    frozenset({"description", "desc", "text"}),
    frozenset({"link_url", "url", "apply_url"}),
    frozenset({"tag", "category", "group", "eyebrow", "kicker"}),
)


def widget_key(
    section_type: str, template_code: str | None, layout: str | None
) -> tuple[str, str, str | None] | None:
    if not template_code:
        return None
    common = _common_layout(section_type, layout)
    if common:
        # 공통 블록 (T-357) — 템플릿과 상관없이 한 벌
        return (COMMON_TEMPLATE, section_type, common)
    return (
        template_code,
        section_type,
        layout if section_type == "CONTENT_BLOCK" else None,
    )


def widget_kind(
    section_type: str, template_code: str | None, layout: str | None
) -> str | None:
    key = widget_key(section_type, template_code, layout)
    if key and key[0] == COMMON_TEMPLATE:
        return COMMON_WIDGET_KINDS.get(key[2] or "")
    return CODE_WIDGET_KINDS.get(key) if key else None


def widget_for(
    section_type: str, template_code: str | None, layout: str | None
) -> Widget | None:
    """그 섹션의 위젯 — 코드형 템플릿 섹션은 템플릿 + 종류 + 배치로, 아니면 종류로."""
    common = _common_layout(section_type, layout)
    if template_code and common:
        return COMMON_WIDGETS[common]
    if template_code:
        return CODE_WIDGETS.get(
            (
                template_code,
                section_type,
                layout if section_type == "CONTENT_BLOCK" else None,
            )
        )
    return WIDGETS.get(section_type)


def _layout_of(settings: Any) -> str | None:
    for item in settings or []:
        if item.field_key == LAYOUT_KEY:
            return item.field_value or None
    return None


def loaded_widget(section: Section) -> Widget | None:
    """칸(settings)을 읽어 둔 섹션의 위젯 (발행 전 검사)"""
    return widget_for(
        section.section_type, section.template_code, _layout_of(section.settings)
    )


async def section_widget(db: AsyncSession, section: Section) -> Widget | None:
    """섹션 행의 위젯 — 배치(layout)는 칸에서 읽는다"""
    layout = None
    if section.template_code and section.section_type == "CONTENT_BLOCK":
        layout = (
            await db.execute(
                select(SectionSetting.field_value).where(
                    SectionSetting.section_id == section.id,
                    SectionSetting.field_key == LAYOUT_KEY,
                )
            )
        ).scalar_one_or_none()
    return widget_for(section.section_type, section.template_code, layout)


# 처음 추천 — 자리마다 먼저 볼 기본 칸 (이름이 같은 칸이 있으면 그것을 먼저)
_DEFAULTS: dict[str, tuple[str, ...]] = {
    "title": ("title",),
    "question": ("title",),
    "section_title": ("title",),
    "description": ("summary",),
    "answer": ("body", "summary"),
    "body": ("body", "summary"),
    "image_url": ("thumbnail",),
    "image_alt": ("title",),
    "link_url": ("url",),
    # 코드형 템플릿 블록 (T-309)
    "name": ("title",),
    "name_it": ("title",),
    "title_it": ("title",),
    "text": ("summary", "body"),
    "alt": ("title",),
    # 목록 안 목록 (T-347)
    "event": ("title",),
    "logo_url": ("thumbnail",),
    "group": ("category",),
}


# ───────────────────────── 데이터 칸 ─────────────────────────


@dataclass(frozen=True)
class SourceField:
    key: str
    label: str
    kind: str | None  # None = 위젯 자리에 넣을 수 없음
    reason: str | None = None


_CONTENT_BUILTINS = (
    SourceField("title", "제목", KIND_TEXT),
    SourceField("summary", "요약", KIND_TEXT),
    SourceField("body", "본문", KIND_TEXT),
    SourceField("thumbnail", "대표 사진", KIND_IMAGE),
    SourceField("published_at", "공개일", KIND_TEXT),
    SourceField("category", "카테고리", KIND_TEXT),
)
_BOARD_BUILTINS = (
    SourceField("title", "제목", KIND_TEXT),
    SourceField("summary", "본문 요약", KIND_TEXT),
    SourceField("thumbnail", "첫 사진", KIND_IMAGE),
    SourceField("published_at", "공개일", KIND_TEXT),
    SourceField(POST_URL_FIELD, "글 주소", KIND_LINK),
)
_TEXT_TYPES = frozenset(
    {"TEXT", "TEXTAREA", "NUMBER", "DATE", "SELECT", "PHONE", "EMAIL", "RICH_TEXT"}
)
_REASONS = {
    "MULTI_SELECT": "여러 값을 고르는 칸이라 한 자리에 넣을 수 없어요.",
    "RATING": "별점 칸이라 넣을 수 없어요.",
    "FILE": "파일 칸은 넣을 수 없어요.",
    "REFERENCE": "다른 콘텐츠를 고르는 칸이라 넣을 수 없어요.",
    "GROUP": "여러 줄 칸이라 한 자리에 넣을 수 없어요.",
}


def custom_field(key: str, label: str, field_type: str) -> SourceField:
    full = f"field:{key}"
    if field_type in _TEXT_TYPES:
        return SourceField(full, label, KIND_TEXT)
    if field_type == "URL":
        return SourceField(full, label, KIND_LINK)
    if field_type == "IMAGE":
        return SourceField(full, label, KIND_IMAGE)
    if field_type == "BOOLEAN":
        return SourceField(full, label, KIND_FLAG)
    if field_type == "VIDEO":
        return SourceField(full, label, KIND_VIDEO)
    return SourceField(
        full, label, None, _REASONS.get(field_type, "넣을 수 없는 칸이에요.")
    )


def mismatch_reason(slot: Slot, field: SourceField) -> str | None:
    """그 자리에 그 칸을 넣을 수 없는 까닭 — 넣을 수 있으면 None."""
    if field.kind is None:
        return field.reason
    if field.key == POST_URL_FIELD and slot.kind != KIND_LINK:
        return MSG_POST_URL
    if field.kind in ACCEPTS[slot.kind]:
        return None
    want, have = KIND_LABELS[slot.kind], KIND_LABELS[field.kind]
    return f"{want} 자리에는 {have} 칸을 넣을 수 없어요."


def suggest_mapping(widget: Widget, fields: list[SourceField]) -> dict[str, str]:
    """이름이 같은 칸 → 기본 칸 → 자리 이름으로 시작하는 칸 하나, 맞는 종류만."""
    mapping: dict[str, str] = {}
    for slot in widget.slots:
        usable = [f for f in fields if mismatch_reason(slot, f) is None]
        named = next(
            (f for f in usable if same_name(f.label) == same_name(slot.label)), None
        )
        picked = named or next(
            (f for key in _DEFAULTS.get(slot.key, ()) for f in usable if f.key == key),
            None,
        )
        if picked is None:
            # 자리 이름으로 시작하는 칸이 하나면 그것 — '가격' ← '가격 안내' (T-311)
            prefix = [
                f
                for f in usable
                if same_name(f.label).startswith(same_name(slot.label))
            ]
            picked = prefix[0] if len(prefix) == 1 else None
        if picked is None and slot.kind != KIND_TEXT:
            # 사진 · 링크 자리는 그 종류 칸이 하나면 그것
            only = [f for f in usable if f.kind == slot.kind]
            picked = only[0] if len(only) == 1 else None
        if picked is not None:
            mapping[slot.key] = picked.key
    return mapping


# ───────────────────────── 원본 읽기 ─────────────────────────


@dataclass
class Source:
    kind: str
    id: UUID
    name: str
    active: bool
    fields: list[SourceField]
    board: Board | None = None


async def _content_type(
    db: AsyncSession, tenant_id: UUID, type_id: UUID
) -> ContentType | None:
    return (
        await db.execute(
            select(ContentType).where(
                ContentType.tenant_id == tenant_id,
                ContentType.id == type_id,
                ContentType.deleted_at.is_(None),
            )
        )
    ).scalar_one_or_none()


async def _type_fields(db: AsyncSession, type_id: UUID) -> list[ContentTypeField]:
    return list(
        (
            await db.execute(
                select(ContentTypeField)
                .where(
                    ContentTypeField.type_id == type_id,
                    ContentTypeField.deleted_at.is_(None),
                )
                .order_by(ContentTypeField.display_order)
            )
        ).scalars()
    )


async def _board(db: AsyncSession, tenant_id: UUID, board_id: UUID) -> Board | None:
    return (
        await db.execute(
            select(Board).where(
                Board.tenant_id == tenant_id,
                Board.id == board_id,
                Board.deleted_at.is_(None),
            )
        )
    ).scalar_one_or_none()


async def _board_fields(db: AsyncSession, board: Board) -> list[SourceField]:
    fields = await field_service.list_fields(db, board.id)
    return [
        *_BOARD_BUILTINS,
        *(
            custom_field(f.field_key, f.label, f.field_type)
            for f in fields
            if f.is_visible
        ),
    ]


async def load_source(
    db: AsyncSession, tenant_id: UUID, kind: str, source_id: UUID
) -> Source | None:
    if kind == SOURCE_CONTENT:
        content_type = await _content_type(db, tenant_id, source_id)
        if content_type is None:
            return None
        fields = await _type_fields(db, content_type.id)
        return Source(
            kind,
            content_type.id,
            content_type.name,
            content_type.is_active,
            [
                *_CONTENT_BUILTINS,
                *(custom_field(f.field_key, f.label, f.field_type) for f in fields),
            ],
        )
    if kind == SOURCE_BOARD:
        board = await _board(db, tenant_id, source_id)
        if board is None or board.system_key not in (None, board_service.NOTICE_KEY):
            return None
        return Source(
            kind,
            board.id,
            board.name,
            board.status == "ACTIVE",
            await _board_fields(db, board),
            board=board,
        )
    return None


async def list_sources(db: AsyncSession, tenant_id: UUID, widget: Widget) -> list[dict]:
    """고를 수 있는 데이터 — 콘텐츠 유형(스위치가 켜져 있을 때) · 게시판."""
    sources: list[dict] = []
    if await feature_service.is_enabled(db, tenant_id, content_section.FEATURE_KEY):
        types = (
            await db.execute(
                select(ContentType)
                .where(
                    ContentType.tenant_id == tenant_id,
                    ContentType.deleted_at.is_(None),
                )
                .order_by(ContentType.display_order, ContentType.created_at)
            )
        ).scalars()
        for t in list(types):
            source = await load_source(db, tenant_id, SOURCE_CONTENT, t.id)
            categories = (
                await db.execute(
                    select(ContentCategory)
                    .where(
                        ContentCategory.type_id == t.id,
                        ContentCategory.deleted_at.is_(None),
                    )
                    .order_by(ContentCategory.display_order)
                )
            ).scalars()
            assert source is not None
            sources.append(
                _source_view(
                    source,
                    widget,
                    [{"id": c.id, "name": c.name} for c in categories],
                    CONTENT_SORTS,
                )
            )
    boards = (
        await db.execute(
            select(Board)
            .where(Board.tenant_id == tenant_id, Board.deleted_at.is_(None))
            .order_by(Board.created_at)
        )
    ).scalars()
    for board in list(boards):
        if board_service.is_member_only(board):
            continue
        source = await load_source(db, tenant_id, SOURCE_BOARD, board.id)
        if source is None:
            continue
        board_categories = (
            await db.execute(
                select(BoardCategory)
                .where(
                    BoardCategory.board_id == board.id,
                    BoardCategory.deleted_at.is_(None),
                )
                .order_by(BoardCategory.display_order)
            )
        ).scalars()
        sources.append(
            _source_view(
                source,
                widget,
                [{"id": c.id, "name": c.name} for c in board_categories],
                BOARD_SORTS,
            )
        )
    return sources


def _source_view(
    source: Source, widget: Widget, categories: list[dict], sorts: tuple[str, ...]
) -> dict:
    return {
        "kind": source.kind,
        "id": source.id,
        "name": source.name,
        "is_active": source.active,
        "fields": [
            {
                "key": f.key,
                "label": f.label,
                "kind": f.kind,
                "reason": f.reason,
            }
            for f in source.fields
        ],
        "categories": categories,
        "sorts": list(sorts),
        "suggested_mapping": suggest_mapping(widget, source.fields),
    }


# ───────────────────────── 검사 ─────────────────────────


def _invalid(message: str, field: str) -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail={"code": "VALIDATION_ERROR", "message": message, "field": field},
    )


def _uuid(raw: Any, message: str, field: str) -> UUID:
    value = str(raw or "").strip().lower()
    if not _UUID.match(value):
        raise _invalid(message, field)
    return UUID(value)


async def validate(
    db: AsyncSession, tenant_id: UUID, widget: Widget | None, raw: dict[str, Any]
) -> dict[str, Any]:
    """저장할 data_source — 모양 · 원본 · 필터 · 매핑 · 필수 자리를 확인해 정리한다.

    직접 입력(manual)이면 연결 설정은 검사 없이 남긴다(되돌릴 때 쓰게).
    """
    if widget is None:
        raise _invalid(MSG_UNSUPPORTED, "section_type")
    mode = raw.get("mode")
    if mode not in (MODE_CONTENT, MODE_MANUAL):
        raise _invalid(MSG_MODE, "mode")
    if mode == MODE_MANUAL:
        kept = {k: v for k, v in raw.items() if k != "mode"}
        try:
            json.dumps(kept)
        except (TypeError, ValueError) as exc:
            raise _invalid(MSG_MODE, "mode") from exc
        return {"mode": MODE_MANUAL, **kept}

    source_raw: dict[str, Any] = (
        raw["source"] if isinstance(raw.get("source"), dict) else {}
    )
    kind = source_raw.get("kind")
    if kind not in (SOURCE_CONTENT, SOURCE_BOARD):
        raise _invalid(MSG_SOURCE, "source")
    source_id = _uuid(source_raw.get("id"), MSG_SOURCE, "source")
    if kind == SOURCE_CONTENT and not await feature_service.is_enabled(
        db, tenant_id, content_section.FEATURE_KEY
    ):
        raise _invalid(MSG_CONTENT_OFF, "source")
    source = await load_source(db, tenant_id, kind, source_id)
    if source is None:
        raise _invalid(MSG_SOURCE_MISSING, "source")
    if not source.active:
        raise _invalid(MSG_SOURCE_INACTIVE, "source")
    if source.board is not None and board_service.is_member_only(source.board):
        raise _invalid(MSG_BOARD_MEMBER, "source")

    clean: dict[str, Any] = {
        "mode": MODE_CONTENT,
        "source": {"kind": kind, "id": str(source.id)},
    }
    category = raw.get("category_id")
    if category:
        category_id = _uuid(category, MSG_CATEGORY, "category_id")
        query = (
            select(ContentCategory.id).where(
                ContentCategory.id == category_id,
                ContentCategory.type_id == source.id,
                ContentCategory.deleted_at.is_(None),
            )
            if kind == SOURCE_CONTENT
            else select(BoardCategory.id).where(
                BoardCategory.id == category_id,
                BoardCategory.board_id == source.id,
                BoardCategory.deleted_at.is_(None),
            )
        )
        found = (await db.execute(query)).first()
        if found is None:
            raise _invalid(MSG_CATEGORY, "category_id")
        clean["category_id"] = str(category_id)
    tag = raw.get("tag_id")
    if tag:
        if kind != SOURCE_CONTENT:
            raise _invalid(MSG_TAG, "tag_id")
        tag_id = _uuid(tag, MSG_TAG, "tag_id")
        found = (
            await db.execute(
                select(ContentTag.id).where(
                    ContentTag.tenant_id == tenant_id,
                    ContentTag.id == tag_id,
                    ContentTag.deleted_at.is_(None),
                )
            )
        ).first()
        if found is None:
            raise _invalid(MSG_TAG, "tag_id")
        clean["tag_id"] = str(tag_id)
    sorts = CONTENT_SORTS if kind == SOURCE_CONTENT else BOARD_SORTS
    sort = raw.get("sort") or sorts[0]
    if sort not in sorts:
        raise _invalid(MSG_SORT, "sort")
    clean["sort"] = sort
    if widget.repeat:
        try:
            limit = int(raw.get("limit") or DEFAULT_LIMIT)
        except (TypeError, ValueError) as exc:
            raise _invalid(MSG_LIMIT, "limit") from exc
        if not LIMIT_MIN <= limit <= widget.max_limit:
            raise _invalid(
                f"개수는 {LIMIT_MIN}~{widget.max_limit}개로 정해 주세요.", "limit"
            )
        clean["limit"] = limit
    if widget.displays:
        display = raw.get("display") or widget.displays[0]
        if display not in widget.displays:
            raise _invalid(MSG_DISPLAY, "display")
        clean["display"] = display
    empty_text = " ".join(str(raw.get("empty_text") or "").split())
    if len(empty_text) > EMPTY_TEXT_MAX:
        raise _invalid(MSG_EMPTY_TEXT, "empty_text")
    if empty_text:
        clean["empty_text"] = empty_text

    mapping_raw: dict[str, Any] = (
        raw["mapping"] if isinstance(raw.get("mapping"), dict) else {}
    )
    slots = {s.key: s for s in widget.slots}
    fields = {f.key: f for f in source.fields}
    mapping: dict[str, str] = {}
    for slot_key, field_key in mapping_raw.items():
        if not field_key:
            continue
        slot = slots.get(slot_key)
        if slot is None:
            raise _invalid(MSG_SLOT, f"mapping.{slot_key}")
        field = fields.get(str(field_key))
        if field is None:
            raise _invalid(MSG_FIELD, f"mapping.{slot_key}")
        reason = mismatch_reason(slot, field)
        if reason:
            raise _invalid(reason, f"mapping.{slot_key}")
        mapping[slot_key] = field.key
    for slot in widget.slots:
        if slot.required and slot.key not in mapping:
            raise _invalid(MSG_REQUIRED.format(label=slot.label), f"mapping.{slot.key}")
    clean["mapping"] = mapping
    return clean


def is_connected(data_source: dict[str, Any] | None) -> bool:
    return bool(data_source) and data_source.get("mode") == MODE_CONTENT  # type: ignore[union-attr]


# ───────────────────────── 결과 ─────────────────────────


def _date(value: Any) -> str:
    if isinstance(value, datetime):
        return value.date().isoformat()
    return str(value or "")[:10]


def _keep_lines(raw: Any) -> str:
    """줄마다 빈칸만 정리하고 줄바꿈은 살린다 — 빈 줄은 뺀다."""
    lines = (" ".join(line.split()) for line in str(raw).splitlines())
    return "\n".join(line for line in lines if line)[:TEXT_MAX]


def _paragraphs(raw: Any) -> str:
    """문단을 빈 줄로 나눈 글자 — 본문 노드는 맨 위 노드마다, 글자는 줄마다 (T-367)."""
    if isinstance(raw, list):
        parts = [body_text(node, TEXT_MAX) for node in raw]
    else:
        parts = [" ".join(line.split()) for line in str(raw or "").splitlines()]
    return "\n\n".join(p for p in parts if p)[:TEXT_MAX]


def _value(
    field: SourceField,
    row: dict[str, Any],
    board_slug: str | None,
    keep_lines: bool = False,
    paras: bool = False,
) -> str:
    """데이터 한 줄 → 그 칸의 값(글자). 사진 · 링크는 주소."""
    key = field.key
    if paras and field.kind == KIND_TEXT:
        if key.startswith("field:"):
            name = key.removeprefix("field:")
            raw = next((f["value"] for f in row["fields"] if f["key"] == name), None)
        else:
            raw = row.get(key)
        if raw is not None and key not in ("title", "published_at", "category"):
            return _paragraphs(raw)
    if key.startswith("field:"):
        name = key.removeprefix("field:")
        value = next((f["value"] for f in row["fields"] if f["key"] == name), None)
        if field.kind == KIND_FLAG:
            return FLAG_TRUE if value is True or value == FLAG_TRUE else ""
        if isinstance(value, list | dict):
            return body_text(value, TEXT_MAX)
        if value is None:
            return ""
        if keep_lines:
            return _keep_lines(value)
        return " ".join(str(value).split())[:TEXT_MAX]
    if key == "summary" and keep_lines:
        return _keep_lines(row.get("summary") or "")
    if key == "published_at":
        return _date(row.get("published_at"))
    if key == "url":
        return f"{POST_LINK_PREFIX}{board_slug}:{row['id']}" if board_slug else ""
    if key == "body":
        return body_text(row.get("body"), TEXT_MAX)
    if key == "thumbnail":
        return str(row.get("thumbnail") or "")
    return " ".join(str(row.get(key) or "").split())[:TEXT_MAX]


async def _rows(
    db: AsyncSession,
    tenant: Tenant,
    data_source: dict[str, Any],
    limit: int,
    locale: str | None = None,
) -> tuple[Source, list[dict]] | None:
    """원본의 공개 데이터 — 못 보여 주면 None (홈페이지는 직접 입력 값으로)."""
    source_raw = data_source.get("source") or {}
    try:
        source_id = UUID(str(source_raw.get("id")))
    except ValueError:
        return None
    kind = str(source_raw.get("kind") or "")
    source = await load_source(db, tenant.id, kind, source_id)
    if source is None or not source.active:
        return None
    category = data_source.get("category_id")
    category_id = UUID(category) if category else None
    if kind == SOURCE_CONTENT:
        tag = data_source.get("tag_id")
        items = await content_section.public_items(
            db,
            tenant,
            source.id,
            limit=limit,
            sort=data_source.get("sort") or "order",
            category_id=category_id,
            tag_id=UUID(tag) if tag else None,
            with_body=True,
            locale=locale,
        )
        if isinstance(items, str):
            return None
        return source, items
    board = source.board
    assert board is not None
    if board_service.is_member_only(board):
        return None
    posts = await board_service.list_section_posts(
        db,
        board,
        size=limit,
        sort=data_source.get("sort") or "latest",
        category_id=category_id,
    )
    fields = await field_service.list_fields(db, board.id)
    visible = [f for f in fields if f.is_visible]
    return source, [
        board_service.section_post_item(p, visible, with_body=False) for p in posts
    ]


async def resolve(
    db: AsyncSession,
    tenant: Tenant,
    widget: Widget | None,
    data_source: dict[str, Any],
    *,
    limit: int | None = None,
    locale: str | None = None,
) -> list[dict[str, str]] | None:
    """연결 결과 — 항목마다 {위젯 자리: 값}. 못 보여 주면 None."""
    if widget is None or not is_connected(data_source):
        return None
    count = limit or (
        min(int(data_source.get("limit") or DEFAULT_LIMIT), widget.max_limit)
        if widget.repeat
        else 1
    )
    loaded = await _rows(db, tenant, data_source, count, locale)
    if loaded is None:
        return None
    source, rows = loaded
    fields = {f.key: f for f in source.fields}
    board_slug = source.board.slug if source.board is not None else None
    mapping = data_source.get("mapping") or {}
    result = []
    for row in rows:
        item = {}
        for slot in widget.slots:
            field = fields.get(mapping.get(slot.key, ""))
            item[slot.key] = (
                _value(field, row, board_slug, slot.lines, slot.paras)
                if field is not None and mismatch_reason(slot, field) is None
                else ""
            )
        result.append(item)
    return result


def list_values(
    widget: Widget, items: list[dict[str, str]], current: dict[str, str]
) -> dict[str, str]:
    """반복 위젯의 칸 값(JSON 글자) — 목록 안 목록 블록은 묶어서 (T-347)."""
    assert widget.setting_key is not None
    if widget.shape is not None:
        return widget.shape(items, current)
    return {widget.setting_key: json.dumps(items, ensure_ascii=False)}


def _with_values(
    section: PublicSectionResponse, widget: Widget, items: list[dict[str, str]]
) -> PublicSectionResponse:
    current = {s.field_key: s.field_value or "" for s in section.settings}
    values: dict[str, str] = (
        list_values(widget, items, current)
        if widget.setting_key
        else (items[0] if items else {s.key: "" for s in widget.slots})
    )
    settings = [s for s in section.settings if s.field_key not in values]
    settings += [
        PublicSettingItem(
            field_key=key,
            field_value=value,
            value_type="JSON" if widget.setting_key else "STRING",
        )
        for key, value in values.items()
    ]
    return section.model_copy(
        update={"settings": settings, "bound_keys": sorted(values)}
    )


async def apply_to_sections(
    db: AsyncSession, tenant: Tenant, sections: list[PublicSectionResponse]
) -> list[PublicSectionResponse]:
    """홈페이지에 내보낼 섹션 — 연결한 위젯은 칸 값을 연결 결과로 바꾼다.

    코드형 템플릿 블록(T-309)은 지금 템플릿 + 종류 + 배치로 찾는다 — 공개 데이터의
    섹션은 지금 템플릿이 그리는 것뿐이다(다른 템플릿 섹션은 보관돼 빠짐). 그 템플릿이
    그 블록을 연결 블록으로 등록하지 않았으면 연결은 남기고 직접 입력 값 그대로.
    """
    if not any(is_connected(s.data_source) for s in sections):
        return sections
    code = await code_layout.current_code(db, tenant.id)
    result = []
    for section in sections:
        widget = widget_for(
            section.section_type,
            None if section.section_type in code_layout.LINKED_TYPES else code,
            _layout_of(section.settings),
        )
        if widget is not None and is_connected(section.data_source):
            # 언어 페이지(T-285)면 그 언어 번역으로
            items = await resolve(
                db,
                tenant,
                widget,
                section.data_source or {},
                locale=locale_of_key(section.page_key or "home"),
            )
            if items is not None:
                section = _with_values(section, widget, items)
        result.append(section)
    return result


# 스튜디오에서 바로 고칠 수 있는 콘텐츠 칸 (T-378d) — 글자 칸만
# 사진 · 날짜 · 고르기 칸은 콘텐츠 화면에서
EDITABLE_BUILTINS = frozenset({"title", "summary"})
EDITABLE_FIELD_TYPES = frozenset(
    {"TEXT", "TEXTAREA", "NUMBER", "PHONE", "EMAIL", "URL"}
)
MSG_ITEM_SHAPED = "이 블록은 항목을 묶어서 보여 줘서 하나씩 고칠 수 없어요."
MSG_NOT_CONNECTED = "데이터와 연결된 블록이 아니에요."
# 모양 함수 중 항목을 건너뛰거나 묶지 않아 n 번째 카드 = n 번째 데이터인 것
ORDERED_SHAPES = (card_shape,)


async def bound_item(
    db: AsyncSession, tenant_id: UUID, section: Section, index: int
) -> dict:
    """연결 결과의 index 번째 항목 — 어느 콘텐츠 · 글인지와 칸마다 원본 칸.

    항목을 묶거나 건너뛰어 그리는 블록(연혁 · 고객사 · 영상 …)은 순서가 원본과 달라 400.
    원본을 못 읽거나 그만큼 항목이 없으면 404.
    """
    widget = await section_widget(db, section)
    data_source = section.data_source or {}
    if widget is None or not is_connected(data_source):
        raise _invalid(MSG_NOT_CONNECTED, "section")
    if widget.shape is not None and widget.shape not in ORDERED_SHAPES:
        raise _invalid(MSG_ITEM_SHAPED, "index")
    count = (
        min(int(data_source.get("limit") or DEFAULT_LIMIT), widget.max_limit)
        if widget.repeat
        else 1
    )
    tenant = await _tenant(db, tenant_id)
    loaded = await _rows(db, tenant, data_source, count)
    if loaded is None or not 0 <= index < len(loaded[1]):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    source, rows = loaded
    row = rows[index]
    is_content = source.kind == SOURCE_CONTENT
    types: dict[str, str] = {}
    if is_content:
        types = {f.field_key: f.field_type for f in await _type_fields(db, source.id)}
    # 번역 페이지면 고치는 대상이 번역이라 콘텐츠 화면에서
    locale = locale_of_key(section.page_key or "home")
    editable = is_content and locale == DEFAULT_LOCALE
    fields = {f.key: f for f in source.fields}
    mapping = data_source.get("mapping") or {}
    board_slug = source.board.slug if source.board is not None else None
    result = []
    for slot in widget.slots:
        field = fields.get(mapping.get(slot.key, ""))
        if field is None or mismatch_reason(slot, field) is not None:
            continue
        own = field.key in EDITABLE_BUILTINS or (
            field.key.startswith("field:")
            and types.get(field.key.removeprefix("field:")) in EDITABLE_FIELD_TYPES
        )
        result.append(
            {
                "slot": slot.key,
                "label": slot.label,
                "field": field.key,
                "kind": field.kind or KIND_TEXT,
                "value": _value(field, row, board_slug, keep_lines=True),
                "editable": editable and own,
            }
        )
    return {
        "source_kind": source.kind,
        "source_id": source.id,
        "source_name": source.name,
        "item_id": row["id"],
        "title": str(row.get("title") or ""),
        "status": "DRAFT" if row.get("is_draft") else "PUBLISHED",
        "published_at": _date(row.get("published_at")),
        "editable": editable,
        "fields": result,
    }


def widget_view(widget: Widget | None) -> dict | None:
    if widget is None:
        return None
    return {
        "label": widget.label,
        "repeat": widget.repeat,
        "displays": list(widget.displays),
        "max_limit": widget.max_limit,
        "starter": widget.starter_preset is not None,
        "slots": [
            {"key": s.key, "label": s.label, "kind": s.kind, "required": s.required}
            for s in widget.slots
        ],
    }


# ───────────────────────── 화면 · 저장 · 미리보기 ─────────────────────────


async def get_section(db: AsyncSession, tenant_id: UUID, section_id: UUID) -> Section:
    section = (
        await db.execute(
            select(Section).where(
                Section.tenant_id == tenant_id,
                Section.id == section_id,
                Section.deleted_at.is_(None),
            )
        )
    ).scalar_one_or_none()
    if section is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    return section


async def view(db: AsyncSession, tenant_id: UUID, section: Section) -> dict:
    """[데이터 연결] 탭 — 위젯 자리 · 고를 수 있는 데이터 · 지금 연결."""
    widget = await section_widget(db, section)
    block_name = None
    if section.block_id is not None:
        block_name = (
            await db.execute(
                select(ContentBlock.name).where(
                    ContentBlock.id == section.block_id,
                    ContentBlock.deleted_at.is_(None),
                )
            )
        ).scalar_one_or_none()
    return {
        "section_id": section.id,
        "section_type": section.section_type,
        "supported": widget is not None,
        "widget": widget_view(widget),
        "data_source": section.data_source,
        "sources": await list_sources(db, tenant_id, widget) if widget else [],
        "block_name": block_name,
        "problems": await problems(
            db, await _tenant(db, tenant_id), widget, section.data_source
        ),
    }


async def save(
    db: AsyncSession, tenant_id: UUID, section: Section, raw: dict[str, Any]
) -> dict[str, Any]:
    """검사해 초안 섹션에 저장 — 홈페이지는 발행하면 바뀐다(디자인과 같게)."""
    clean = await validate(db, tenant_id, await section_widget(db, section), raw)
    if clean["mode"] == MODE_CONTENT:
        source = clean["source"]
        # 화면 구성이 자기 자신으로 돌아오는 연결은 막는다 (T-283, PM-05 참조 순환)
        if await content_reference.would_loop(
            db,
            tenant_id,
            (content_reference.SOURCE_SECTION, section.id),
            [(source["kind"], UUID(source["id"]))],
        ):
            raise _invalid(MSG_LOOP, "source")
    section.data_source = clean
    section.updated_at = datetime.now(UTC)
    await db.commit()
    return clean


async def preview(
    db: AsyncSession, tenant: Tenant, section: Section, raw: dict[str, Any]
) -> dict:
    """저장 전 값으로 실제 결과 앞 3개."""
    widget = await section_widget(db, section)
    clean = await validate(db, tenant.id, widget, raw)
    if clean["mode"] != MODE_CONTENT:
        return {"available": False, "items": [], "empty_text": None}
    items = await resolve(db, tenant, widget, clean, limit=PREVIEW_COUNT)
    return {
        "available": items is not None,
        "items": (items or [])[:PREVIEW_COUNT],
        "empty_text": clean.get("empty_text"),
    }


# ───────────────────────── 무결성 · 원본 변경 (T-283, V3-19) ─────────────────────────

LEVEL_ERROR = "error"
LEVEL_WARNING = "warning"
CODE_SOURCE_DELETED = "REF_DELETED"
CODE_SOURCE_INACTIVE = "REF_INACTIVE"
CODE_SOURCE_EMPTY = "REF_EMPTY"
CODE_MAPPING_MISSING = "MAPPING_MISSING"
CODE_MAPPING_TYPE = "MAPPING_TYPE"
CODE_CATEGORY_GONE = "FILTER_GONE"

MSG_P_DELETED = (
    "연결한 데이터가 지워졌어요. 다른 데이터를 고르거나 직접 입력으로 돌려 주세요."
)
MSG_P_CONTENT_OFF = "콘텐츠 관리가 꺼져 있어 홈페이지에는 직접 입력 값이 보여요."
MSG_P_INACTIVE = "연결한 데이터를 꺼 두거나 운영을 멈춰 직접 입력 값이 보여요."
MSG_P_MEMBER = "회원만 읽는 게시판이 되어 홈페이지에는 직접 입력 값이 보여요."
MSG_P_EMPTY = "공개된 데이터가 없어 빈 결과(문구)가 보여요."
MSG_P_MISSING = "'{slot}' 자리에 넣던 칸이 데이터에서 사라졌어요. 다시 골라 주세요."
MSG_P_TYPE = "'{slot}' 자리에 넣던 칸의 종류가 바뀌었어요 — {reason}"
MSG_P_REQUIRED = "'{slot}' 자리에 넣을 칸을 골라 주세요."
MSG_P_FILTER = "고른 카테고리 · 태그가 지워졌어요. 필터를 다시 골라 주세요."


def _problem(level: str, code: str, message: str, field: str | None) -> dict:
    return {"level": level, "code": code, "message": message, "field": field}


async def _filter_gone(
    db: AsyncSession, source: Source, data_source: dict[str, Any]
) -> bool:
    category, tag = data_source.get("category_id"), data_source.get("tag_id")
    if category:
        model = ContentCategory if source.kind == SOURCE_CONTENT else BoardCategory
        alive = (
            await db.execute(
                select(model.id).where(
                    model.id == UUID(str(category)), model.deleted_at.is_(None)
                )
            )
        ).first()
        if alive is None:
            return True
    if tag:
        alive = (
            await db.execute(
                select(ContentTag.id).where(
                    ContentTag.id == UUID(str(tag)), ContentTag.deleted_at.is_(None)
                )
            )
        ).first()
        if alive is None:
            return True
    return False


async def problems(
    db: AsyncSession, tenant: Tenant, widget: Widget | None, data_source: Any
) -> list[dict]:
    """연결한 위젯의 문제 — 원본 지워짐 · 꺼짐 · 매핑 칸 사라짐 · 종류 바뀜 · 빈 결과.

    오류(error)는 발행을 막고, 경고(warning)는 확인 뒤 발행 (발행 전 검사 T-276).
    """
    if widget is None or not isinstance(data_source, dict):
        return []
    if not is_connected(data_source):
        return []
    source_raw = data_source.get("source") or {}
    kind = str(source_raw.get("kind") or "")
    try:
        source_id = UUID(str(source_raw.get("id")))
    except ValueError:
        return [_problem(LEVEL_ERROR, CODE_SOURCE_DELETED, MSG_P_DELETED, "source")]
    if kind == SOURCE_CONTENT and not await feature_service.is_enabled(
        db, tenant.id, content_section.FEATURE_KEY
    ):
        return [
            _problem(LEVEL_WARNING, CODE_SOURCE_INACTIVE, MSG_P_CONTENT_OFF, "source")
        ]
    source = await load_source(db, tenant.id, kind, source_id)
    if source is None:
        return [_problem(LEVEL_ERROR, CODE_SOURCE_DELETED, MSG_P_DELETED, "source")]
    result: list[dict] = []
    if not source.active:
        result.append(
            _problem(LEVEL_WARNING, CODE_SOURCE_INACTIVE, MSG_P_INACTIVE, "source")
        )
    elif source.board is not None and board_service.is_member_only(source.board):
        result.append(
            _problem(LEVEL_WARNING, CODE_SOURCE_INACTIVE, MSG_P_MEMBER, "source")
        )
    fields = {f.key: f for f in source.fields}
    mapping = data_source.get("mapping") or {}
    for slot in widget.slots:
        key = mapping.get(slot.key)
        level = LEVEL_ERROR if slot.required else LEVEL_WARNING
        where = f"mapping.{slot.key}"
        if not key:
            if slot.required:
                result.append(
                    _problem(
                        LEVEL_ERROR,
                        CODE_MAPPING_MISSING,
                        MSG_P_REQUIRED.format(slot=slot.label),
                        where,
                    )
                )
            continue
        field = fields.get(key)
        if field is None:
            result.append(
                _problem(
                    level,
                    CODE_MAPPING_MISSING,
                    MSG_P_MISSING.format(slot=slot.label),
                    where,
                )
            )
            continue
        reason = mismatch_reason(slot, field)
        if reason:
            result.append(
                _problem(
                    level,
                    CODE_MAPPING_TYPE,
                    MSG_P_TYPE.format(slot=slot.label, reason=reason),
                    where,
                )
            )
    if await _filter_gone(db, source, data_source):
        result.append(
            _problem(LEVEL_WARNING, CODE_CATEGORY_GONE, MSG_P_FILTER, "category_id")
        )
    if source.active and not any(p["code"] == CODE_SOURCE_INACTIVE for p in result):
        rows = await _rows(db, tenant, data_source, 1)
        if rows is not None and not rows[1]:
            result.append(
                _problem(LEVEL_WARNING, CODE_SOURCE_EMPTY, MSG_P_EMPTY, "source")
            )
    return result


def section_bound_keys(section: Section) -> list[str]:
    """칸을 읽어 둔 섹션 행 — 연결 중이면 연결로 채우는 칸 (관리자 폼 잠금, T-310)"""
    if not is_connected(section.data_source):
        return []
    return sorted(bound_settings(loaded_widget(section)))


def bound_settings(widget: Widget | None) -> set[str]:
    """연결하면 연결 결과로 바뀌는 위젯 칸 — 발행 전 필수 칸 검사에서 뺀다."""
    if widget is None:
        return set()
    if widget.setting_key:
        return {widget.setting_key, *widget.extra_keys}
    return {s.key for s in widget.slots}


async def _tenant(db: AsyncSession, tenant_id: UUID) -> Tenant:
    tenant = await db.get(Tenant, tenant_id)
    if tenant is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    return tenant


async def local_copy(
    db: AsyncSession, tenant: Tenant, section: Section
) -> list[dict[str, str]]:
    """연결 해제(로컬 복사) — 지금 연결 결과를 위젯 칸 값으로 (저장은 부른 쪽이)."""
    widget = await section_widget(db, section)
    if widget is None or not is_connected(section.data_source):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=MSG_NOT_CONNECTED
        )
    items = await resolve(db, tenant, widget, section.data_source or {})
    if items is None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail=MSG_DETACH_UNAVAILABLE
        )
    if widget.setting_key:
        current = {
            row.field_key: row.field_value or ""
            for row in (
                await db.execute(
                    select(SectionSetting).where(
                        SectionSetting.section_id == section.id
                    )
                )
            ).scalars()
        }
        return [
            {"field_key": key, "field_value": value, "value_type": "JSON"}
            for key, value in list_values(widget, items, current).items()
        ]
    first = items[0] if items else {}
    return [
        {
            "field_key": s.key,
            "field_value": first.get(s.key, ""),
            "value_type": "STRING",
        }
        for s in widget.slots
    ]


async def to_manual(db: AsyncSession, section: Section) -> None:
    """연결을 끄고(설정은 남김) 직접 입력으로."""
    section.data_source = {**(section.data_source or {}), "mode": MODE_MANUAL}
    section.updated_at = datetime.now(UTC)
    await db.commit()
