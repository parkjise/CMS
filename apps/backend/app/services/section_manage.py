"""섹션 추가 · 삭제 + 요금제 섹션 수 한도 (기획서 AD-02 · 3.2 · 오픈 이슈 #6, T-037-A).

- BASIC: 5개 고정 — 추가 · 삭제 불가 (처음 만들어진 섹션은 그대로 둔다)
- STANDARD: 홈 섹션 10개까지 / PREMIUM: 무제한
- 한도는 서버에서 강제한다 (오픈 이슈 #6 — 화면 제한만으로는 API 직접 호출을 못 막음)
- 코드형 템플릿 기본 페이지(T-307, 기획서 11.12)도 그 템플릿 블록을 더하고 지운다 —
  홈은 템플릿의 모든 블록, 서브 페이지는 직접 페이지와 같은 블록. 상단 제목 띠 ·
  게시판 · 예약 섹션은 지우지 않는다 (그 페이지의 기능)
- 직접 만든 페이지(T-241)는 코드형 · 테마형 모두 추가 · 삭제 — 한도는 페이지마다
  같은 값. 코드형은 템플릿 샘플의 서브 페이지 섹션(상단 비주얼 · 사진+글 배치 ·
  연혁 · 오시는 길)을 샘플 값 그대로 넣는다
"""

import json
import uuid
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.data.template_samples import load_sample
from app.models.page import Page
from app.models.section import Section, SectionSetting
from app.models.template import Template, TenantTemplateOverride
from app.models.tenant import Tenant
from app.services import code_layout, site_cache
from app.services import feature as feature_service

HOME_PAGE = "home"
LABEL_MAX_LEN = 100

# 요금제별 홈 섹션 수 한도 — None 은 무제한
SECTION_LIMITS: dict[str, int | None] = {
    "FREE": 5,
    "BASIC": 5,
    "STANDARD": 10,
    "PREMIUM": None,
}
# FREE · BASIC 은 '고정' — 개수와 상관없이 추가 · 삭제를 막는다 (모르는 요금제도 고정)
FIXED_PLANS = frozenset({"FREE", "BASIC"})

# 테마형 템플릿 홈페이지가 그릴 수 있는 섹션 (client SectionRenderer)
THEME_SECTION_TYPES: dict[str, str] = {
    "HERO_BANNER": "메인 배너",
    "INTRO": "소개",
    "SERVICES": "서비스",
    "GALLERY": "갤러리",
    "CONTACT": "문의하기",
    "MAP": "지도",
    # 게시판 최신 글 (T-185) — 템플릿 기본 섹션이 아니라 테마 전환 때 만들지 않는다
    "BOARD_LATEST": "게시판 연결",
    # 독립 콘텐츠 (T-258) — CONTENT_MANAGE 가 켜진 사업체만 추가할 수 있다
    "CONTENT_LIST": "콘텐츠 연결",
    # 새 위젯 (T-273, PM-04) — 직접 입력
    "TEXT": "텍스트",
    "CARD_GRID": "카드 그리드",
    "CTA": "행동 유도 (CTA)",
    "FAQ": "자주 묻는 질문",
}

# 새 섹션이 빈 화면이 되지 않도록 넣는 시작 문구 — '샘플' 표시가 붙어 바꾸도록 안내된다
# 새 위젯 예시 항목 (T-273)
_STARTER_CARDS = [
    {
        "title": "카드 제목",
        "description": "카드 설명을 입력하세요.",
        "image_url": "",
        "image_alt": "",
        "link_url": "",
    }
]
_STARTER_FAQ = [
    {"question": "자주 묻는 질문을 입력하세요", "answer": "답변을 입력하세요."}
]

STARTER_SETTINGS: dict[str, dict[str, str]] = {
    "HERO_BANNER": {
        "main_title": "새 메인 배너 제목을 입력하세요",
        "sub_copy": "짧은 소개 문구를 입력하세요",
    },
    "INTRO": {"intro_text": "사업체를 소개하는 글을 입력하세요."},
    "SERVICES": {"section_title": "서비스 안내", "services_list": "[]"},
    "GALLERY": {"section_title": "갤러리", "gallery_items": "[]"},
    "CONTACT": {"section_title": "문의하기", "description": "궁금한 점을 남겨 주세요."},
    "MAP": {"address": "주소를 입력하세요"},
    # 게시판은 고객이 고른다 — 고르기 전에는 홈페이지에 보이지 않는다
    "BOARD_LATEST": {"section_title": "최신 글"},
    # 유형은 고객이 고른다 — 고르기 전에는 홈페이지에 보이지 않는다
    "CONTENT_LIST": {"section_title": "콘텐츠"},
    # 새 위젯 (T-273) — 목록은 예시 항목 하나(관리자 목록 편집이 칸을 안다)
    "TEXT": {"section_title": "제목을 입력하세요", "body": "본문을 입력하세요."},
    "CARD_GRID": {
        "section_title": "카드 그리드",
        "cards": json.dumps(_STARTER_CARDS, ensure_ascii=False),
    },
    "CTA": {
        "main_title": "지금 바로 문의하세요",
        "sub_copy": "짧은 설명을 입력하세요",
        "cta_text": "문의하기",
        "cta_url": "/",
    },
    "FAQ": {
        "section_title": "자주 묻는 질문",
        "faq_items": json.dumps(_STARTER_FAQ, ensure_ascii=False),
    },
}

PLAN_FIXED_MESSAGE = (
    "현재 요금제에서는 섹션 구성이 고정되어 있습니다. "
    "STANDARD 이상에서 섹션을 추가 · 삭제할 수 있어요."
)
CODE_FIXED_SECTION_MESSAGE = (
    "상단 제목 띠 · 게시판 · 예약 섹션은 지울 수 없습니다. 필요 없으면 숨겨 주세요."
)

# 코드형 템플릿 어느 페이지에나 더할 수 있는 연결 섹션 (T-262) — 기본 페이지는
# 정해진 구성 뒤에 붙고, 이 섹션만 더하고 지울 수 있다
LINKED_SECTION_TYPES: dict[str, str] = {
    "BOARD_LATEST": "게시판 연결",
    "CONTENT_LIST": "콘텐츠 연결",
}


class SectionLimitError(Exception):
    """요금제 한도 · 고정 구성 — 422 PLAN_LIMIT_EXCEEDED."""


class SectionTypeError(ValueError):
    """지원하지 않는 섹션 종류 · 템플릿 — 400."""


class PlacedParentError(LookupError):
    """얹을 섹션이 없거나 얹을 수 없는 섹션 (T-384b)"""


class PageNotFoundError(LookupError):
    """섹션을 넣을 페이지가 없다 (지운 · 없는 · 스위치 꺼짐) — 404."""


PAGES_FEATURE = "CUSTOM_PAGES"
# 코드형 직접 페이지에 넣지 않는 섹션 — 메인 전용 · 게시판(공지 · 상담 · 예약 화면 전용)
CODE_PAGE_EXCLUDED = frozenset(
    {
        "HERO_SLIDER",
        "INTRO",
        "STATS",
        "SERVICES",
        "VIDEO_PLAYLIST",
        "NOTICE_LATEST",
        "BOARD",
    }
)


@dataclass
class SectionLimits:
    plan_type: str
    count: int
    limit: int | None
    can_add: bool
    can_delete: bool
    reason: str | None
    addable_types: list[dict] = field(default_factory=list)
    # 지울 수 있는 섹션 종류 — None 이면 모두 (코드형 기본 페이지는 T-307 규칙)
    deletable_types: list[str] | None = None
    # [기본 구성으로 되돌리기] — 코드형 기본 페이지 (T-307)
    can_reset: bool = False


async def _plan_type(db: AsyncSession, tenant_id: UUID) -> str:
    tenant = await db.get(Tenant, tenant_id)
    return tenant.plan_type if tenant else "BASIC"


async def _code_template(db: AsyncSession, tenant_id: UUID) -> str | None:
    """코드형 템플릿이면 그 코드(없으면 ''), 테마형이면 None"""
    row = await db.execute(
        select(Template.renderer, Template.code)
        .join(TenantTemplateOverride, TenantTemplateOverride.template_id == Template.id)
        .where(TenantTemplateOverride.tenant_id == tenant_id)
    )
    found = row.first()
    if found is None or found.renderer != "code":
        return None
    return found.code or ""


async def _uses_code_template(db: AsyncSession, tenant_id: UUID) -> bool:
    return await _code_template(db, tenant_id) is not None


async def _page_count(db: AsyncSession, tenant_id: UUID, page_key: str) -> int:
    result = await db.execute(
        select(func.count())
        .select_from(Section)
        .where(
            Section.tenant_id == tenant_id,
            Section.page_key == page_key,
            Section.deleted_at.is_(None),
        )
    )
    return int(result.scalar_one())


async def _is_custom_page(db: AsyncSession, tenant_id: UUID, page_key: str) -> bool:
    """섹션을 넣을 수 있는 직접 만든 페이지 — 스위치가 꺼졌으면 없다 (T-241)"""
    if not await feature_service.is_enabled(db, tenant_id, PAGES_FEATURE):
        return False
    found = await db.execute(
        select(Page.id).where(
            Page.tenant_id == tenant_id,
            Page.page_key == page_key,
            Page.origin == "CUSTOM",
            Page.deleted_at.is_(None),
        )
    )
    return found.scalar() is not None


# 공통 블록 (T-356, 전환 기획서 4.3) — 어느 코드형 템플릿에서든 그 템플릿 스타일로.
# 홈페이지 templates/shared/common/layouts.ts 와 같게 둔다. 템플릿 전용 블록이 없는
# 콘텐츠를 담는 자리라 템플릿을 바꿔도 남길 대상 (보관 · 변환은 T-359)
COMMON_LAYOUTS: tuple[str, ...] = (
    "common-heading",
    "common-richtext",
    "common-media",
    "common-button",
    # 반복 블록 (T-357)
    "common-cards",
    "common-list",
    "common-gallery",
    "common-timeline",
    "common-faq",
    # 표 · 지도 · 문의 폼 · 조직도 · 직원 소개 (T-358)
    "common-table",
    "common-map",
    "common-form",
    "common-org",
    "common-team",
    # 구분선 · 이미지 (T-378c, 스튜디오 기획 4장)
    "common-divider",
    "common-image",
    # 빈 섹션 (T-384b, 스튜디오 기획 2장 2번) — 높이만 있는 빈 자리, 요소를 얹는 바탕
    "common-spacer",
)

# 기본 블록 (T-378c) — 버튼 · 구분선 · 이미지. 코드형 템플릿의 모든 페이지(기본 · 직접 ·
# 공통)에 넣을 수 있다. 공통 블록이라 템플릿을 바꿔도 남는다 (T-359)
BASIC_LAYOUTS: tuple[str, ...] = (
    "common-button",
    "common-divider",
    "common-image",
    "common-spacer",
)

# 기본 블록 칸 값 — 홈페이지 CommonBasic.tsx · 관리자 basicBlock.ts 와 같게
BUTTON_SIZES = ("sm", "md", "lg", "xl")
BUTTON_WIDTHS = ("auto", "wide", "full")
BUTTON_SHAPES = ("fill", "outline")
DIVIDER_WEIGHTS = ("thin", "thick")
DIVIDER_LENGTHS = ("short", "full")
PHOTO_RATIOS = ("16:9", "4:3", "1:1", "3:4")
PHOTO_WIDTHS = ("full", "wide", "center", "small")
PHOTO_FOCUSES = ("top", "center", "bottom")
SPACER_HEIGHTS = ("sm", "md", "lg")

# 섹션 위에 얹는 요소 (T-384b) — 제목 · 텍스트 · 버튼 · 이미지 · 구분선. 상위 섹션의
# 하위 블록이고 자리는 style.place. 한 섹션에 이만큼까지
PLACED_LAYOUTS: tuple[str, ...] = (
    "common-heading",
    "common-richtext",
    "common-button",
    "common-image",
    "common-divider",
)
PLACED_MAX = 20


def is_common_layout(layout: str | None) -> bool:
    return layout in COMMON_LAYOUTS


async def _is_common_page(db: AsyncSession, tenant_id: UUID, page_key: str) -> bool:
    """공통 페이지 (T-359) — 이전 템플릿에서 같은 주소로 남긴 페이지 (스위치 무관)"""
    found = await db.execute(
        select(Page.id).where(
            Page.tenant_id == tenant_id,
            Page.page_key == page_key,
            Page.origin == "COMMON",
            Page.deleted_at.is_(None),
        )
    )
    return found.scalar() is not None


# 공통 블록 처음 값 (T-359c) — 어느 템플릿에서나 같은 글. 사진은 고객이 넣는다.
# 목록은 항목 두세 개로 [항목 추가]가 같은 모양을 따라가게
_STARTER_BODY = [
    {
        "type": "paragraph",
        "content": [{"type": "text", "text": "여기에 내용을 적어 주세요."}],
    }
]
COMMON_STARTERS: dict[str, dict[str, Any]] = {
    "common-heading": {
        "eyebrow": "TITLE",
        "title": "제목을 입력하세요",
        "subtitle": "",
    },
    "common-richtext": {"title": "", "body": _STARTER_BODY},
    "common-media": {
        "title": "제목을 입력하세요",
        "image_url": "",
        "image_alt": "",
        "body": "여기에 내용을 적어 주세요.",
        "image_side": "right",
    },
    "common-button": {
        "button_label": "자세히 보기",
        "button_url": "/",
        "button_size": "md",
        "button_width": "auto",
        "button_shape": "fill",
    },
    # 칸 이름에 image 를 넣지 않는다 — 서버가 사진 주소 칸으로 본다 (edit._value_type)
    "common-divider": {"divider_weight": "thin", "divider_length": "full"},
    "common-spacer": {"spacer_height": "md"},
    "common-image": {
        "image_url": "",
        "image_alt": "",
        "caption": "",
        "photo_ratio": "4:3",
        "photo_width": "full",
        "photo_focus": "center",
        "photo_radius": "0",
    },
    "common-cards": {
        "title": "카드",
        "items": [
            {
                "title": f"카드 {n}",
                "description": "설명을 적어 주세요.",
                "image_url": "",
            }
            for n in (1, 2, 3)
        ],
    },
    "common-list": {
        "title": "목록",
        "items": [
            {"title": f"항목 {n}", "description": "설명을 적어 주세요.", "link_url": ""}
            for n in (1, 2, 3)
        ],
    },
    "common-gallery": {
        "title": "갤러리",
        "photos": [{"image_url": "", "alt": "", "caption": ""} for _ in range(3)],
    },
    "common-timeline": {
        "title": "연혁",
        "events": [
            {"year": "2026", "month": "", "event": "주요 일을 적어 주세요."},
            {"year": "2025", "month": "", "event": "주요 일을 적어 주세요."},
        ],
    },
    "common-faq": {
        "title": "자주 묻는 질문",
        "faqs": [
            {"question": f"질문 {n}을 적어 주세요.", "answer": "답변을 적어 주세요."}
            for n in (1, 2)
        ],
    },
    "common-table": {
        "title": "표",
        "columns": [{"label": "항목"}, {"label": "내용"}],
        "rows": [
            {"c1": "항목 1", "c2": "내용을 적어 주세요."},
            {"c1": "항목 2", "c2": "내용을 적어 주세요."},
        ],
    },
    "common-map": {
        "title": "오시는 길",
        "address": "",
        "phone": "",
        "description": "",
        "map_embed_url": "",
    },
    "common-form": {
        "title": "문의하기",
        "types": ["일반 문의", "기타"],
        "submit_label": "문의 보내기",
    },
    "common-org": {
        "title": "조직도",
        "root_label": "CEO",
        "root_title": "대표",
        "branches": [{"title": "부서 1"}, {"title": "부서 2"}],
    },
    "common-team": {
        "title": "직원 소개",
        "members": [
            {"role": "직책", "name": f"이름 {n}", "description": "", "image_url": ""}
            for n in (1, 2)
        ],
    },
}


def basic_kinds() -> list[dict]:
    """코드형 모든 페이지에 넣을 기본 블록 (T-378c) — 버튼 · 구분선 · 이미지"""
    return [k for k in common_kinds() if k["variant"] in BASIC_LAYOUTS]


def common_kinds() -> list[dict]:
    """공통 페이지에 넣을 수 있는 공통 블록 (T-359c) — 배치마다 하나"""
    return [
        {
            "section_type": "CONTENT_BLOCK",
            "variant": layout,
            "label": LAYOUT_LABELS.get(layout, layout),
            "settings": {"layout": layout, **COMMON_STARTERS[layout]},
        }
        for layout in COMMON_LAYOUTS
    ]


# 사진+글 배치 이름 — 샘플 섹션 이름(브랜드 이야기 · 약속 …)은 내용이라 겹치고 낯설다
LAYOUT_LABELS: dict[str, str] = {
    # 공통 블록 (T-356)
    "common-heading": "제목",
    "common-richtext": "서식 본문",
    "common-media": "사진과 글",
    "common-button": "버튼",
    "common-cards": "카드",
    "common-list": "목록",
    "common-gallery": "갤러리",
    "common-timeline": "타임라인",
    "common-faq": "자주 묻는 질문",
    "common-table": "표",
    "common-map": "지도",
    "common-form": "문의 폼",
    "common-org": "조직도",
    "common-team": "직원 소개",
    "common-divider": "구분선",
    "common-image": "이미지",
    "common-spacer": "빈 섹션",
    "page-intro": "소개 문구",
    "media-row": "사진 + 글",
    "strength-list": "강점 목록",
    "area-rows": "영역 소개",
    "photo-gallery": "사진 모음",
    "consult-links": "상담 안내",
    "split-story": "좌우 이야기",
    "split-story-reverse": "좌우 이야기 (반대)",
    "milestone-split": "주요 이력",
    "banner-split": "배너 + 글",
    "criteria-cards": "기준 카드",
    "value-circles": "가치 소개",
    # oliva 서브 페이지 (T-304)
    "story-intro": "소개 글",
    "kitchen-story": "주방 이야기",
    "season-story": "계절 이야기",
    "story-moments": "장면 소개",
    "menu-signature": "대표 메뉴",
    "menu-carte": "메뉴판",
    "drink-list": "음료 목록",
    "course-feature": "코스 소개",
    "dining-guide": "식사 안내",
    "space-materials": "공간 소재",
    "seat-cards": "자리 소개",
    "light-time": "시간대 소개",
    "photo-collection": "사진 모음",
    "map-detail": "위치 안내",
    "transit-guide": "찾아오는 방법",
    "visit-checklist": "방문 안내",
    "booking-steps": "예약 과정",
    "visit-faq": "방문 문답",
    "reservation-cta": "예약 안내",
    # luma 메인 (병원형, T-318a)
    "quick-info": "진료 정보 띠",
    "treatments": "진료과목 카드",
    "doctors": "의료진 소개",
    "clinic-tour": "공간 둘러보기",
    "media": "미디어 카드",
    "faq": "자주 묻는 질문",
    # luma 병원 소개 묶음 (T-318b)
    "sub-story": "진료철학 (사진 · 글)",
    "sub-values": "진료 기준 카드",
    "sub-process": "첫 방문 단계",
    "sub-cta": "예약 안내 띠",
    "doctor-profiles": "의료진 프로필",
    "equipment": "장비 소개 (분류 탭)",
    "visit-info": "진료시간 · 오시는 길",
    "visit-map": "지도",
    "tour-gallery": "공간 사진 넘기기",
    "detail-list": "번호 붙은 안내",
    # luma 진료 페이지 (T-318c)
    "treatment-guide": "진료 안내 (사진 · 개념도)",
    "treatment-options": "하위 진료 바로가기",
    "treatment-process": "진료 과정 · 주의 사항",
    # luma 치료사례 · 커뮤니티 (T-318d)
    "story-board": "카드 게시판 (분류 · 검색 · 글 화면)",
    "faq-search": "자주 묻는 질문 (검색 · 분류)",
    "reservation-form": "온라인 예약 신청",
    # dyna 회사 페이지 (기업형, T-314b)
    "corp-stats": "숫자 카드",
    "corp-profile": "회사 정보 표",
    "corp-cards": "사진 카드",
    "corp-cta": "안내 배너",
    "corp-greeting": "대표 인사말",
    "corp-values": "아이콘 카드",
    "corp-statements": "미션 · 비전",
    "corp-org": "조직도",
    "corp-location": "거점 안내 · 지도",
    "corp-table": "사양 표",
    "corp-badges": "인증 · 특허 카드",
    "corp-mix": "사업 비중 · 레퍼런스",
    "corp-partners": "고객사 · 파트너",
    "corp-downloads": "자료실 목록",
    "corp-faq": "자주 묻는 질문",
    "corp-jobs": "채용 공고",
    "corp-inquiry": "기업 문의 폼",
}


def _sample_value(value: object) -> tuple[str, str]:
    if isinstance(value, str):
        return value, "STRING"
    return json.dumps(value, ensure_ascii=False), "JSON"


def _code_kind(sample: dict) -> dict | None:
    """샘플 섹션 하나 → 직접 페이지에 넣을 종류 (메인 전용 · 게시판이면 None)"""
    stype = sample.get("section_type")
    settings = sample.get("settings") or {}
    if stype in CODE_PAGE_EXCLUDED or not isinstance(settings, dict):
        return None
    variant = settings.get("layout") if stype == "CONTENT_BLOCK" else None
    return {
        "section_type": stype,
        "variant": variant,
        "label": LAYOUT_LABELS.get(variant or "") or sample.get("label") or stype,
        "settings": settings,
    }


def _code_sample_pages(code: str) -> list[tuple[str, list[dict]]]:
    """샘플 서브 페이지마다 넣을 수 있는 종류 [(page_key, [kind])] — 홈 제외"""
    return [
        (page_key, [k for k in map(_code_kind, sections) if k is not None])
        for page_key, sections in (load_sample(code).get("pages") or {}).items()
        if page_key != HOME_PAGE
    ]


def code_home_kinds(code: str) -> list[dict]:
    """코드형 홈에 더할 수 있는 블록 — 템플릿 샘플의 모든 블록, 배치마다 하나 (T-307).

    상단 제목 띠 · 게시판 · 예약 · 최신 공지는 빼고(그 페이지 기능), 메인 전용 블록도
    넣는다.
    """
    kinds: list[dict] = []
    seen: set[tuple[str, str | None]] = set()
    sample_pages = load_sample(code).get("pages") or {}
    ordered = [sample_pages.get(HOME_PAGE) or []] + [
        sections for key, sections in sample_pages.items() if key != HOME_PAGE
    ]
    for sections in ordered:
        for sample in sections:
            stype = sample.get("section_type")
            settings = sample.get("settings") or {}
            if stype in code_layout.NOT_ADDABLE_TYPES or not isinstance(settings, dict):
                continue
            variant = settings.get("layout") if stype == "CONTENT_BLOCK" else None
            if (stype, variant) in seen:
                continue
            seen.add((stype, variant))
            kinds.append(
                {
                    "section_type": stype,
                    "variant": variant,
                    "label": LAYOUT_LABELS.get(variant or "")
                    or sample.get("label")
                    or stype,
                    "settings": settings,
                }
            )
    return kinds


def code_default_kinds(code: str, page_key: str) -> list[dict]:
    """코드형 기본 페이지에 더할 블록 — 홈은 전부, 서브 페이지는 직접 페이지와 같게"""
    if page_key == HOME_PAGE:
        return code_home_kinds(code)
    return [
        k
        for k in code_page_kinds(code)
        if k["section_type"] not in code_layout.NOT_ADDABLE_TYPES
    ]


def code_deletable_types(code: str) -> list[str]:
    """코드형 기본 페이지에서 지울 수 있는 종류 — 상단 제목 띠 · 게시판 · 예약 빼고"""
    types = {
        sample.get("section_type")
        for sections in (load_sample(code).get("pages") or {}).values()
        for sample in sections
    }
    # 기본 블록(T-378c, CONTENT_BLOCK)은 어느 페이지에서나 지운다
    types.add("CONTENT_BLOCK")
    return sorted(
        t for t in types if t and t not in code_layout.UNDELETABLE_TYPES
    ) + list(LINKED_SECTION_TYPES)


def code_page_kinds(code: str) -> list[dict]:
    """코드형 직접 페이지에 넣을 수 있는 섹션 — 샘플 서브 페이지 섹션, 배치마다 하나.

    [{section_type, variant, label, settings}] — variant 는 사진+글 배치(layout),
    없으면 None.
    """
    kinds: list[dict] = []
    seen: set[tuple[str, str | None]] = set()
    for _, page_kinds in _code_sample_pages(code):
        for kind in page_kinds:
            if (kind["section_type"], kind["variant"]) in seen:
                continue
            seen.add((kind["section_type"], kind["variant"]))
            kinds.append(kind)
    return kinds


# 테마형 추천 구성 (T-247) — 직접 페이지는 위에 페이지 이름이 이미 나와 메인 배너는 뺀다
THEME_RECIPES: list[tuple[str, str, list[str]]] = [
    ("intro", "소개 페이지", ["INTRO", "GALLERY", "CONTACT"]),
    ("services", "서비스 안내", ["INTRO", "SERVICES", "CONTACT"]),
    ("location", "오시는 길", ["INTRO", "MAP", "CONTACT"]),
]


async def page_recipes(
    db: AsyncSession, tenant_id: UUID, titles: dict[str, str]
) -> list[dict]:
    """페이지 추가의 '추천 구성' (기획서 PM-02, T-247) — [{key, label, sections}].

    코드형은 템플릿 샘플의 서브 페이지 구성(넣을 수 있는 섹션 2개 이상) 그대로 ·
    샘플 값, 테마형은 THEME_RECIPES(갤러리는 스위치가 켜졌을 때만) · 시작 문구.
    titles 는 페이지 주소 → 이름 (코드형 구성 이름).
    """
    code = await _code_template(db, tenant_id)
    if code is not None:
        return [
            {"key": key, "label": titles.get(key, key), "sections": kinds}
            for key, kinds in _code_sample_pages(code)
            if len(kinds) >= 2
        ]
    gallery_on = await feature_service.is_enabled(db, tenant_id, "GALLERY_SECTION")
    return [
        {
            "key": key,
            "label": label,
            "sections": [
                {
                    "section_type": t,
                    "variant": None,
                    "label": THEME_SECTION_TYPES[t],
                    "settings": None,
                }
                for t in types
                if t != "GALLERY" or gallery_on
            ],
        }
        for key, label, types in THEME_RECIPES
    ]


async def add_recipe_sections(
    db: AsyncSession, tenant_id: UUID, page_key: str, sections: list[dict]
) -> None:
    """추천 구성 섹션을 새 페이지에 — 페이지 섹션 한도까지, commit 은 호출한 쪽에서"""
    limit = SECTION_LIMITS.get(await _plan_type(db, tenant_id), SECTION_LIMITS["BASIC"])
    code = await _code_template(db, tenant_id)
    for order, kind in enumerate(sections[:limit] if limit is not None else sections):
        await add_starter_section(
            db,
            tenant_id,
            kind["section_type"],
            kind["label"],
            order,
            page_key=page_key,
            settings=kind["settings"],
            template_code=code or None,
        )


async def get_limits(
    db: AsyncSession, tenant_id: UUID, page_key: str = HOME_PAGE
) -> SectionLimits:
    """page_key 페이지의 섹션 한도 · 넣을 수 있는 종류 (없으면 PageNotFoundError)"""
    plan = await _plan_type(db, tenant_id)
    code = await _code_template(db, tenant_id)
    custom = page_key != HOME_PAGE and await _is_custom_page(db, tenant_id, page_key)
    # 공통 페이지 (T-359c) — 공통 블록 + 연결 섹션 (새 템플릿 전용 블록은 T-362)
    common = (
        code is not None
        and page_key != HOME_PAGE
        and not custom
        and await _is_common_page(db, tenant_id, page_key)
    )
    if page_key != HOME_PAGE and not custom and code is None:
        raise PageNotFoundError(page_key)
    count = await _page_count(db, tenant_id, page_key)
    limit = SECTION_LIMITS.get(plan, SECTION_LIMITS["BASIC"])
    gallery_on = await feature_service.is_enabled(db, tenant_id, "GALLERY_SECTION")
    contents_on = await feature_service.is_enabled(db, tenant_id, "CONTENT_MANAGE")
    linked = [
        {"section_type": t, "label": label, "variant": None}
        for t, label in LINKED_SECTION_TYPES.items()
        if t != "CONTENT_LIST" or contents_on
    ]
    deletable: list[str] | None = None
    if common:
        types = [
            {
                "section_type": k["section_type"],
                "label": k["label"],
                "variant": k["variant"],
            }
            for k in common_kinds()
        ] + linked
    elif code is not None and not custom:
        # 코드형 기본 페이지 — 그 템플릿 블록 + 연결 섹션을 더하고 지운다 (T-307)
        types = [
            {
                "section_type": k["section_type"],
                "label": k["label"],
                "variant": k["variant"],
            }
            for k in code_default_kinds(code, page_key) + basic_kinds()
        ] + linked
        deletable = code_deletable_types(code)
    elif code is not None:
        types = [
            {
                "section_type": k["section_type"],
                "label": k["label"],
                "variant": k["variant"],
            }
            for k in code_page_kinds(code) + basic_kinds()
        ] + linked
    else:
        types = [
            {"section_type": t, "label": label}
            for t, label in THEME_SECTION_TYPES.items()
            if (t != "GALLERY" or gallery_on) and (t != "CONTENT_LIST" or contents_on)
        ]

    can_reset = code is not None and not custom and not common
    if plan in FIXED_PLANS or plan not in SECTION_LIMITS:
        return SectionLimits(plan, count, limit, False, False, PLAN_FIXED_MESSAGE)
    if limit is not None and count >= limit:
        reason = (
            f"현재 요금제는 섹션을 {limit}개까지 쓸 수 있습니다. "
            "섹션을 지우거나 PREMIUM 으로 올리면 더 추가할 수 있어요."
        )
        return SectionLimits(
            plan, count, limit, False, True, reason, types, deletable, can_reset
        )
    return SectionLimits(
        plan, count, limit, True, True, None, types, deletable, can_reset
    )


async def block_kinds(db: AsyncSession, tenant_id: UUID) -> list[dict]:
    """공통 블록으로 직접 만들 수 있는 종류 (T-280, CM-04) — 한도와 상관없이.

    테마형은 테마 섹션 종류, 코드형은 직접 페이지에 넣는 종류 + 연결 섹션.
    [{section_type, variant, label, settings}] — settings 는 처음 값(없으면 시작 문구)
    """
    code = await _code_template(db, tenant_id)
    contents_on = await feature_service.is_enabled(db, tenant_id, "CONTENT_MANAGE")
    linked = [
        {"section_type": t, "label": label, "variant": None, "settings": None}
        for t, label in LINKED_SECTION_TYPES.items()
        if t != "CONTENT_LIST" or contents_on
    ]
    if code is not None:
        return [
            {
                "section_type": k["section_type"],
                "label": k["label"],
                "variant": k["variant"],
                "settings": k["settings"],
            }
            for k in code_page_kinds(code)
        ] + linked
    gallery_on = await feature_service.is_enabled(db, tenant_id, "GALLERY_SECTION")
    return [
        {"section_type": t, "label": label, "variant": None, "settings": None}
        for t, label in THEME_SECTION_TYPES.items()
        if (t != "GALLERY" or gallery_on) and (t != "CONTENT_LIST" or contents_on)
    ]


def starter_values(section_type: str, settings: dict | None) -> list[dict]:
    """새 블록의 처음 값 — 섹션을 더할 때와 같은 시작 문구 (T-280)."""
    pairs = (
        {key: _sample_value(value) for key, value in settings.items()}
        if settings is not None
        else {
            key: (value, "JSON" if value.startswith("[") else "STRING")
            for key, value in STARTER_SETTINGS.get(section_type, {}).items()
        }
    )
    return [
        {"field_key": key, "field_value": value, "value_type": value_type}
        for key, (value, value_type) in sorted(pairs.items())
    ]


async def next_home_order(
    db: AsyncSession, tenant_id: UUID, page_key: str = HOME_PAGE
) -> int:
    """그 페이지(기본 홈) 맨 아래 순서"""
    last = await db.execute(
        select(func.max(Section.display_order)).where(
            Section.tenant_id == tenant_id,
            Section.page_key == page_key,
            Section.deleted_at.is_(None),
        )
    )
    max_order = last.scalar_one_or_none()
    return (max_order + 1) if max_order is not None else 0


async def add_starter_section(
    db: AsyncSession,
    tenant_id: UUID,
    section_type: str,
    label: str,
    display_order: int,
    page_key: str = HOME_PAGE,
    settings: dict | None = None,
    template_code: str | None = None,
) -> UUID:
    """시작 문구(샘플 표시)가 든 섹션 하나 — commit 은 호출한 쪽에서.

    settings 를 주면(코드형 샘플 값) 테마형 시작 문구 대신 그 값을 넣는다.
    template_code 는 코드형 템플릿 코드 (연결 섹션이면 넣지 않는다, T-307).
    """
    now = datetime.now(UTC)
    section_id = uuid.uuid4()
    db.add(
        Section(
            id=section_id,
            tenant_id=tenant_id,
            section_type=section_type,
            label=label,
            display_order=display_order,
            is_active=True,
            page_key=page_key,
            template_code=code_layout.section_code(
                section_type,
                template_code,
                (settings or {}).get("layout"),
            ),
            created_at=now,
            updated_at=now,
        )
    )
    starter: dict[str, tuple[str, str]] = (
        {key: _sample_value(value) for key, value in settings.items()}
        if settings is not None
        else {
            key: (value, "JSON" if value.startswith("[") else "STRING")
            for key, value in STARTER_SETTINGS.get(section_type, {}).items()
        }
    )
    for key, (value, value_type) in starter.items():
        db.add(
            SectionSetting(
                id=uuid.uuid4(),
                tenant_id=tenant_id,
                section_id=section_id,
                field_key=key,
                field_value=value,
                value_type=value_type,
                is_sample=True,
                created_at=now,
                updated_at=now,
            )
        )
    return section_id


async def add_section(
    db: AsyncSession,
    tenant_id: UUID,
    section_type: str,
    label: str | None,
    page_key: str = HOME_PAGE,
    variant: str | None = None,
) -> UUID:
    limits = await get_limits(db, tenant_id, page_key)
    if not limits.can_add:
        raise SectionLimitError(limits.reason or "PLAN_LIMIT_EXCEEDED")
    kind = next(
        (
            t
            for t in limits.addable_types
            if t["section_type"] == section_type and t.get("variant") == variant
        ),
        None,
    )
    if kind is None:
        raise SectionTypeError("이 템플릿에서 쓸 수 없는 섹션 종류입니다.")

    name = (label or "").strip() or kind["label"]
    if len(name) > LABEL_MAX_LEN:
        raise SectionTypeError(f"섹션 이름은 {LABEL_MAX_LEN}자 이하여야 합니다.")

    code = await _code_template(db, tenant_id)
    settings = None
    if code is not None and section_type not in LINKED_SECTION_TYPES:
        settings = next(
            k["settings"]
            for k in code_home_kinds(code) + code_page_kinds(code) + common_kinds()
            if k["section_type"] == section_type and k["variant"] == variant
        )
    section_id = await add_starter_section(
        db,
        tenant_id,
        section_type,
        name,
        await next_home_order(db, tenant_id, page_key),
        page_key=page_key,
        settings=settings,
        template_code=code or None,
    )
    await db.commit()
    await site_cache.purge_site(db, tenant_id)
    return section_id


async def delete_section(db: AsyncSession, tenant_id: UUID, section_id: UUID) -> bool:
    """소프트 삭제 + 남은 홈 섹션 순서 다시 매기기. 없는 섹션이면 False."""
    found = await db.execute(
        select(Section).where(
            Section.id == section_id,
            Section.tenant_id == tenant_id,
            Section.deleted_at.is_(None),
        )
    )
    section = found.scalar_one_or_none()
    if section is None:
        return False

    try:
        limits = await get_limits(db, tenant_id, section.page_key)
    except PageNotFoundError:
        # 지운 · 스위치 꺼진 직접 페이지의 섹션 — 고칠 곳이 없으니 지우지도 않는다
        raise SectionLimitError(PLAN_FIXED_MESSAGE) from None
    if not limits.can_delete:
        raise SectionLimitError(limits.reason or "PLAN_LIMIT_EXCEEDED")
    if (
        limits.deletable_types is not None
        and section.section_type not in limits.deletable_types
    ):
        raise SectionLimitError(CODE_FIXED_SECTION_MESSAGE)

    now = datetime.now(UTC)
    section.deleted_at = now
    section.updated_at = now
    # 하위 섹션은 지운 섹션의 상위로 올린다 — 함께 사라지지 않게 (T-270 계층)
    await db.execute(
        update(Section)
        .where(Section.tenant_id == tenant_id, Section.parent_section_id == section.id)
        .values(parent_section_id=section.parent_section_id, updated_at=now)
    )
    await db.flush()

    remaining = await db.execute(
        select(Section.id)
        .where(
            Section.tenant_id == tenant_id,
            Section.page_key == section.page_key,
            Section.deleted_at.is_(None),
        )
        .order_by(Section.display_order)
    )
    for order, sid in enumerate(remaining.scalars().all()):
        await db.execute(
            update(Section)
            .where(Section.id == sid, Section.tenant_id == tenant_id)
            .values(display_order=order)
        )
    await db.commit()
    await site_cache.purge_site(db, tenant_id)
    return True


DUPLICATE_SUFFIX = " (복사)"


async def _variant(db: AsyncSession, tenant_id: UUID, section: Section) -> str | None:
    """사진+글 블록(CONTENT_BLOCK)의 배치(layout) — 그 외는 None"""
    if section.section_type != "CONTENT_BLOCK":
        return None
    value = (
        await db.execute(
            select(SectionSetting.field_value).where(
                SectionSetting.tenant_id == tenant_id,
                SectionSetting.section_id == section.id,
                SectionSetting.field_key == "layout",
            )
        )
    ).scalar_one_or_none()
    return value or None


async def _subtree_last_order(
    db: AsyncSession, tenant_id: UUID, section: Section
) -> int:
    """섹션과 그 하위 섹션(여러 단계) 중 가장 아래 순서."""
    rows = (
        await db.execute(
            select(Section.id, Section.parent_section_id, Section.display_order).where(
                Section.tenant_id == tenant_id,
                Section.page_key == section.page_key,
                Section.deleted_at.is_(None),
            )
        )
    ).all()
    children: dict[UUID | None, list[tuple[UUID, int]]] = {}
    for sid, pid, order in rows:
        children.setdefault(pid, []).append((sid, order))
    last, stack, seen = section.display_order, [section.id], {section.id}
    while stack:
        for sid, order in children.get(stack.pop(), []):
            if sid not in seen:
                seen.add(sid)
                last = max(last, order)
                stack.append(sid)
    return last


async def duplicate_section(
    db: AsyncSession, tenant_id: UUID, section_id: UUID
) -> UUID | None:
    """섹션 복제 (T-270, PM-03) — 바로 아래에 같은 내용 · 디자인 · 연결로. 없으면 None.

    추가와 같은 규칙: 한도 안이고 그 페이지에 넣을 수 있는 종류만(코드형 기본 페이지의
    고정 섹션은 복제하지 않는다). 공통 블록(참조형)은 이어지지 않은 복사본으로.
    """
    section = (
        await db.execute(
            select(Section).where(
                Section.id == section_id,
                Section.tenant_id == tenant_id,
                Section.deleted_at.is_(None),
            )
        )
    ).scalar_one_or_none()
    if section is None:
        return None
    try:
        limits = await get_limits(db, tenant_id, section.page_key)
    except PageNotFoundError:
        raise SectionLimitError(PLAN_FIXED_MESSAGE) from None
    if not limits.can_add:
        raise SectionLimitError(limits.reason or "PLAN_LIMIT_EXCEEDED")
    variant = await _variant(db, tenant_id, section)
    if not any(
        t["section_type"] == section.section_type
        and (t.get("variant") is None or t.get("variant") == variant)
        for t in limits.addable_types
    ):
        raise SectionTypeError("이 섹션은 복제할 수 없습니다.")

    settings = (
        (
            await db.execute(
                select(SectionSetting).where(
                    SectionSetting.section_id == section.id,
                    SectionSetting.tenant_id == tenant_id,
                )
            )
        )
        .scalars()
        .all()
    )
    # 원본(과 그 하위 섹션들) 바로 아래로 — 뒤 섹션들은 한 칸씩 민다
    after = await _subtree_last_order(db, tenant_id, section)
    await db.execute(
        update(Section)
        .where(
            Section.tenant_id == tenant_id,
            Section.page_key == section.page_key,
            Section.deleted_at.is_(None),
            Section.display_order > after,
        )
        .values(display_order=Section.display_order + 1)
    )
    now = datetime.now(UTC)
    copy_id = uuid.uuid4()
    label = section.label[: LABEL_MAX_LEN - len(DUPLICATE_SUFFIX)] + DUPLICATE_SUFFIX
    db.add(
        Section(
            id=copy_id,
            tenant_id=tenant_id,
            section_type=section.section_type,
            label=label,
            display_order=after + 1,
            is_active=section.is_active,
            page_key=section.page_key,
            template_code=section.template_code,
            style=json.loads(json.dumps(section.style or {})),
            data_source=(
                json.loads(json.dumps(section.data_source))
                if section.data_source is not None
                else None
            ),
            schema_version=section.schema_version,
            parent_section_id=section.parent_section_id,
            created_at=now,
            updated_at=now,
        )
    )
    for s in settings:
        db.add(
            SectionSetting(
                id=uuid.uuid4(),
                tenant_id=tenant_id,
                section_id=copy_id,
                field_key=s.field_key,
                field_value=s.field_value,
                value_type=s.value_type,
                is_sample=s.is_sample,
                created_at=now,
                updated_at=now,
            )
        )
    await db.commit()
    await site_cache.purge_site(db, tenant_id)
    return copy_id


async def reset_page_sections(
    db: AsyncSession, tenant_id: UUID, page_key: str
) -> list[UUID]:
    """[기본 구성으로 되돌리기] (T-307) — 코드형 기본 페이지만, 요금제 고정이면 422.

    그 페이지 템플릿 섹션은 휴지통으로, 템플릿 처음 구성(샘플)으로 — 초안이 바뀌고
    홈페이지는 발행하면 바뀐다 (다른 섹션 편집과 같다).
    """
    limits = await get_limits(db, tenant_id, page_key)
    if not limits.can_delete:
        raise SectionLimitError(limits.reason or PLAN_FIXED_MESSAGE)
    template = (
        await db.execute(
            select(Template)
            .join(
                TenantTemplateOverride,
                TenantTemplateOverride.template_id == Template.id,
            )
            .where(TenantTemplateOverride.tenant_id == tenant_id)
        )
    ).scalar_one_or_none()
    if not limits.can_reset:
        raise SectionTypeError(code_layout.MSG_RESET_UNAVAILABLE)
    try:
        created = await code_layout.reset_page(db, tenant_id, template, page_key)
    except code_layout.ResetError as e:
        raise SectionTypeError(str(e)) from None
    await db.commit()
    await site_cache.purge_site(db, tenant_id)
    return created


MSG_PLACED_PARENT = "요소를 얹을 섹션을 찾을 수 없어요."
MSG_PLACED_LAYOUT = (
    "섹션 위에는 제목 · 텍스트 · 버튼 · 이미지 · 구분선만 얹을 수 있어요."
)
MSG_PLACED_NESTED = "얹은 요소 위에는 다시 얹을 수 없어요."
MSG_PLACED_MAX = f"한 섹션에 요소는 {PLACED_MAX}개까지 얹을 수 있어요."
MSG_PLACED_CODE = "코드형 템플릿에서만 섹션 위에 요소를 얹을 수 있어요."


async def add_placed(
    db: AsyncSession,
    tenant_id: UUID,
    parent_id: UUID,
    layout: str,
    place: dict[str, Any],
) -> UUID:
    """섹션 위에 요소 하나 얹기 (T-384b, 스튜디오 기획 2장 2번).

    상위 섹션의 하위 공통 블록으로, 자리는 style.place. 상위 섹션(과 그 하위) 바로
    아래 순서 — 차례대로 그릴 때도 그 섹션 곁. place 는 SectionStyle 로 검사한 값.
    """
    if layout not in PLACED_LAYOUTS:
        raise SectionTypeError(MSG_PLACED_LAYOUT)
    code = await _code_template(db, tenant_id)
    if not code:
        raise SectionTypeError(MSG_PLACED_CODE)
    parent = (
        await db.execute(
            select(Section).where(
                Section.id == parent_id,
                Section.tenant_id == tenant_id,
                Section.deleted_at.is_(None),
            )
        )
    ).scalar_one_or_none()
    if parent is None:
        raise PlacedParentError(MSG_PLACED_PARENT)
    if parent.parent_section_id is not None or "place" in (parent.style or {}):
        raise SectionTypeError(MSG_PLACED_NESTED)
    limits = await get_limits(db, tenant_id, parent.page_key)
    if not limits.can_add:
        raise SectionLimitError(limits.reason or "PLAN_LIMIT_EXCEEDED")
    count = (
        await db.execute(
            select(func.count(Section.id)).where(
                Section.tenant_id == tenant_id,
                Section.parent_section_id == parent.id,
                Section.deleted_at.is_(None),
                Section.style.has_key("place"),
            )
        )
    ).scalar_one()
    if count >= PLACED_MAX:
        raise SectionLimitError(MSG_PLACED_MAX)
    after = await _subtree_last_order(db, tenant_id, parent)
    await db.execute(
        update(Section)
        .where(
            Section.tenant_id == tenant_id,
            Section.page_key == parent.page_key,
            Section.deleted_at.is_(None),
            Section.display_order > after,
        )
        .values(display_order=Section.display_order + 1)
    )
    section_id = await add_starter_section(
        db,
        tenant_id,
        "CONTENT_BLOCK",
        LAYOUT_LABELS.get(layout, layout),
        after + 1,
        page_key=parent.page_key,
        settings={"layout": layout, **COMMON_STARTERS[layout]},
        template_code=code,
    )
    await db.flush()
    await db.execute(
        update(Section)
        .where(Section.id == section_id, Section.tenant_id == tenant_id)
        .values(parent_section_id=parent.id, style={"place": place})
    )
    await db.commit()
    await site_cache.purge_site(db, tenant_id)
    return section_id
