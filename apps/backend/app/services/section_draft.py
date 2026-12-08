"""저장 전 미리보기 (T-206, 상위 기획서 AD-02 · 10.2 #13).

관리자가 섹션 편집 화면에서 [미리보기]를 누르면 저장하지 않은 설정을 Redis 에
10분 보관하고, 홈페이지 미리보기가 그 설정을 덮어 그린다. DB 에는 쓰지 않는다.
설정은 저장할 때와 같은 검사 · 정리(validate_settings)를 거친다 — 공개 주소라서.
"""

import json
import secrets
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.redis import get_redis
from app.schemas.public_site import PublicSettingItem, PublicSiteResponse
from app.schemas.section import SectionSettingUpdate
from app.services import board_latest, content_section
from app.services import section as section_service

DRAFT_TTL_SECONDS = 600


def _key(token: str) -> str:
    return f"section-draft:{token}"


async def create_draft(
    db: AsyncSession,
    tenant_id: UUID,
    section_id: UUID,
    settings: list[SectionSettingUpdate],
) -> tuple[str, str] | None:
    """미리볼 설정을 보관 → (토큰, 섹션이 있는 페이지). 섹션이 없으면 None.

    검사에 걸리면 ValueError — 저장과 같은 문구.
    """
    section = await section_service.get_section_by_id(db, section_id, tenant_id)
    if section is None:
        return None
    current = {s.field_key: s.field_value for s in section.settings}
    section_service.validate_settings(settings, current)
    if section.section_type in board_latest.LATEST_SECTION_TYPES:
        await board_latest.validate_settings(
            db,
            tenant_id,
            settings,
            section_type=section.section_type,
            current=current,
        )
    if section.section_type == content_section.CONTENT_LIST:
        await content_section.validate_settings(
            db, tenant_id, settings, current=current
        )

    payload = {
        "tenant_id": str(tenant_id),
        "section_id": str(section_id),
        "settings": [s.model_dump() for s in settings],
        "page_key": section.page_key,
    }
    return await _store(payload), section.page_key


async def create_page_preview(tenant_id: UUID, page_key: str) -> str:
    """페이지 미리보기 (T-244) — 바꾼 설정 없이 그 페이지를 숨김이어도 보여 준다."""
    payload: dict = {
        "tenant_id": str(tenant_id),
        "section_id": None,
        "settings": [],
        "page_key": page_key,
    }
    return await _store(payload)


async def create_content_preview(
    tenant_id: UUID, page_key: str, content_item: dict
) -> str:
    """콘텐츠 미리보기 (T-279, CM-02) — 그 유형 페이지에 고치는 내용을 섞는다."""
    payload: dict = {
        "tenant_id": str(tenant_id),
        "section_id": None,
        "settings": [],
        "page_key": page_key,
        "content_item": content_item,
    }
    return await _store(payload)


async def create_block_preview(tenant_id: UUID, block: dict) -> str:
    """공통 블록 미리보기 (T-280, CM-04) — 홈 자리에 그 블록 하나만 그린다."""
    payload: dict = {
        "tenant_id": str(tenant_id),
        "section_id": None,
        "settings": [],
        "page_key": "home",
        "block_preview": block,
    }
    return await _store(payload)


async def preview_item(token: str | None, tenant_id: UUID) -> dict | None:
    """미리보기 토큰의 고치는 콘텐츠 — 그 사업체 것일 때만."""
    draft = await load_draft(token) if token else None
    if not draft or draft["tenant_id"] != str(tenant_id):
        return None
    item = draft.get("content_item")
    return item if isinstance(item, dict) else None


async def _store(payload: dict) -> str:
    token = secrets.token_urlsafe(24)
    redis = await get_redis()
    await redis.setex(_key(token), DRAFT_TTL_SECONDS, json.dumps(payload))
    return token


async def load_draft(token: str) -> dict | None:
    if not token or len(token) > 64:
        return None
    redis = await get_redis()
    raw = await redis.get(_key(token))
    return json.loads(raw) if raw else None


async def draft_tenant_id(token: str | None) -> str | None:
    """미리보기 토큰의 사업체 — 없거나 지났으면 None (T-261 초안 콘텐츠)."""
    draft = await load_draft(token) if token else None
    return draft["tenant_id"] if draft else None


def apply_draft(site: PublicSiteResponse, draft: dict) -> PublicSiteResponse:
    """사이트 응답의 그 섹션 설정을 미리볼 값으로 덮는다.

    숨긴 섹션도 미리보기에서는 보이게 한다 — 고치는 중인 화면을 확인하려는 것이라.
    """
    block = draft.get("block_preview")
    if isinstance(block, dict):
        # 공통 블록 미리보기 (T-280) — 홈 섹션 대신 그 블록 하나
        from app.services.content_block import block_preview_section

        site.sections = [
            *[sec for sec in site.sections if (sec.page_key or "home") != "home"],
            block_preview_section(block),
        ]
        return site
    changed = [PublicSettingItem(**s) for s in draft["settings"]]
    keys = {s.field_key for s in changed}
    for section in site.sections:
        if str(section.id) == draft["section_id"]:
            section.is_active = True
            kept = [s for s in section.settings if s.field_key not in keys]
            section.settings = kept + changed
    return site
