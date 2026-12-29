"""AI 로 처음 만들기 · 초안 만들기 (스튜디오 기획 14.1 ② · 14.2 · 14.3, T-395a).

1. [초안 만들기] (start) — 처음 만들기 횟수를 여기서 한 번만 센다
   - 같은 request_id 로 다시 보내면 같은 작업을 돌려준다
     (횟수 · 버전이 두 번 생기지 않게)
   - 지금과 다른 템플릿이면 고객이 확인한 뒤에만 템플릿 화면과 같은 절차로 바꾼다
     (홈페이지 모양이 바로 바뀐다 — 2026-12-28 사용자 결정).
     발행 안 한 수정이 있으면 409
   - 구성안 페이지마다 지금 초안을 "AI 로 만들기 전" 버전으로 남긴다
2. 페이지 만들기 (build_page) — 화면이 페이지마다 차례로 부른다 (④ 만드는 중)
   - 그 페이지의 지금 블록을 초안에서 빼고 구성안 블록(템플릿 예시)을 순서대로 넣는다
   - AI 가 글 칸만 가게에 맞게 바꾼다. 가격 · 영업시간 · 주소 · 전화 · 후기 같은 칸은
     예시 글 그대로 두고 확인 필요(style.review)로 표시한다
   - AI 가 실패하면 그 페이지는 바꾸지 않고 실패로 남긴다 — 그 페이지만 다시 부르면 된다
     (횟수는 다시 빠지지 않는다)
- 모두 초안이다 — 공개 전까지 방문자에게 보이는 글은 그대로 (템플릿을 바꾼 경우 제외)
- 작업 기록은 임시 저장소(Redis)에 하루 — DB 표를 새로 만들지 않는다
- 구성안에 없는 페이지는 그대로 둔다. AI 는 페이지를 지우지 않는다
"""

import json
import logging
import re
import uuid
from datetime import UTC, datetime
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.redis import get_redis
from app.data.template_samples import load_sample
from app.models.section import Section, SectionSetting
from app.models.user import User
from app.schemas.ai_start import (
    BuildJob,
    BuildPageState,
    BuildRequest,
    StartAnswer,
    StartBrief,
)
from app.services import ai as ai_service
from app.services import ai_start, code_layout, page_version
from app.services import template as template_service
from app.services.ai_prompts import build_start_page_messages
from app.services.template_assets import resolve_sample_value

logger = logging.getLogger("app.ai")

JOB_TTL = 60 * 60 * 24  # 하루
LOCK_TTL = 120
BACKUP_MEMO = "AI 로 만들기 전"
VALUE_MAX = 400
# 확인 필요 — 블록 전체 (칸을 특정할 수 없을 때)
REVIEW_ALL = "*"

MSG_USED_UP = ai_start.MSG_USED_UP
MSG_TEMPLATE = "고를 수 없는 템플릿이에요."
MSG_PAGES = "구성안 페이지 · 블록이 템플릿과 맞지 않아요."
MSG_SWITCH = (
    "템플릿이 바뀌면 홈페이지 모양이 바로 바뀌어요. 확인한 뒤 다시 눌러 주세요."
)
MSG_BUSY = "이미 만들고 있어요. 잠시 뒤 다시 확인해 주세요."
MSG_NO_JOB = "만들기 기록이 없어요. 처음부터 다시 시작해 주세요."
MSG_CHANGED = "그 사이 템플릿이 바뀌었어요. 처음부터 다시 시작해 주세요."
MSG_PAGE_FAILED = "이 페이지 글을 만들지 못했어요. [다시 만들기]를 눌러 주세요."

# 사실이라 AI 가 쓰지 않는 칸 — 예시 글 그대로 두고 확인 필요
_FACT_KEY = re.compile(
    r"(hour|address|addr|phone|tel|fax|email|last_order|closed|price|fee|"
    r"parking|business_number|ceo|landmark|times?$|_time|schedule|license)"
)
# 글이 아닌 칸 — 보내지도 바꾸지도 않는다
_SKIP_KEY = re.compile(
    r"(^layout$|url$|href|^link$|image|img|photo|icon|color|video|embed|_alt$|^alt$|"
    r"^variant|^style|^align|_id$|^id$)"
)
_IMAGE_KEY = re.compile(r"(^|_)(image|img|photo|bg)(_url)?$|image_url$")


def _job_key(tenant_id: uuid.UUID, request_id: uuid.UUID) -> str:
    return f"ai-start-job:{tenant_id}:{request_id}"


def _current_key(tenant_id: uuid.UUID) -> str:
    """사업체의 마지막 작업 번호 — 새로 고침해도 이어서 만들게 (T-397)"""
    return f"ai-start-current:{tenant_id}"


async def _load(tenant_id: uuid.UUID, request_id: uuid.UUID) -> dict | None:
    raw = await (await get_redis()).get(_job_key(tenant_id, request_id))
    return json.loads(raw) if raw else None


async def _save(tenant_id: uuid.UUID, job: dict) -> None:
    key = _job_key(tenant_id, uuid.UUID(job["request_id"]))
    await (await get_redis()).setex(key, JOB_TTL, json.dumps(job, ensure_ascii=False))


async def _lock(name: str) -> bool:
    return bool(await (await get_redis()).set(name, "1", nx=True, ex=LOCK_TTL))


async def _unlock(name: str) -> None:
    await (await get_redis()).delete(name)


async def _view(db: AsyncSession, tenant_id: uuid.UUID, job: dict) -> BuildJob:
    return BuildJob(
        request_id=job["request_id"],
        template_code=job["template_code"],
        template_name=job["template_name"],
        switched=job["switched"],
        pages=[
            BuildPageState(
                key=p["key"],
                title=p["title"],
                status=p["status"],
                message=p.get("message"),
            )
            for p in job["pages"]
        ],
        usage=await ai_start.start_usage(db, tenant_id),
    )


def _checked_pages(request: BuildRequest, code: str) -> list[dict]:
    """구성안 페이지 — 그 템플릿에 있는 페이지 · 그 페이지 예시 블록만, 홈은 꼭"""
    catalog = {p.key: p for p in ai_start.catalog(code)}
    out: list[dict] = []
    seen: set[str] = set()
    for page in request.pages:
        known = catalog.get(page.key)
        refs = list(dict.fromkeys(page.refs))
        if (
            known is None
            or page.key in seen
            or len(refs) != len(page.refs)
            or not set(refs) <= {b.ref for b in known.blocks}
        ):
            raise HTTPException(status.HTTP_400_BAD_REQUEST, detail=MSG_PAGES)
        seen.add(page.key)
        # 템플릿 규칙(지도 · 예약 · 가격 등) + 구성안에서 AI 가 확인 필요라 한 블록
        asked = set(page.review) & set(refs)
        review = [
            b.ref
            for b in known.blocks
            if b.ref in refs and (b.review or b.ref in asked)
        ]
        out.append(
            {
                "key": page.key,
                "title": known.title,
                "refs": refs,
                "review": review,
                "status": "pending",
            }
        )
    if "home" not in seen:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail=MSG_PAGES)
    return out


async def _backup(
    db: AsyncSession, tenant_id: uuid.UUID, user: User, keys: list[str]
) -> None:
    """구성안 페이지의 지금 초안을 버전으로 — [버전]에서 되돌릴 수 있다"""
    live = await page_version.live_layouts(db, tenant_id)
    latest = await page_version.latest_versions(db, tenant_id)
    for key in keys:
        layout = live.get(key) or []
        if not layout:
            continue
        await page_version.create_version(
            db,
            tenant_id,
            key,
            layout,
            source=page_version.SOURCE_BACKUP,
            author_id=user.id,
            memo=BACKUP_MEMO,
            previous=latest.get(key),
        )


async def start(
    db: AsyncSession, tenant_id: uuid.UUID, user: User, request: BuildRequest
) -> BuildJob:
    """[초안 만들기] — 확인 · 템플릿 바꾸기 · 버전 남기기 · 횟수 1번 · 작업 기록"""
    existing = await _load(tenant_id, request.request_id)
    if existing is not None:
        return await _view(db, tenant_id, existing)
    lock = f"{_job_key(tenant_id, request.request_id)}:lock"
    if not await _lock(lock):
        raise HTTPException(status.HTTP_409_CONFLICT, detail=MSG_BUSY)
    try:
        usage = await ai_start.start_usage(db, tenant_id)
        if usage.remaining <= 0:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_ENTITY, detail=MSG_USED_UP
            )
        template = next(
            (
                t
                for t in await ai_start.candidates(db, tenant_id)
                if t.id == request.template_id
            ),
            None,
        )
        if template is None or not template.code:
            raise HTTPException(status.HTTP_403_FORBIDDEN, detail=MSG_TEMPLATE)
        pages = _checked_pages(request, template.code)

        switched = await code_layout.current_code(db, tenant_id) != template.code
        if switched:
            if not request.confirm_switch:
                raise HTTPException(status.HTTP_409_CONFLICT, detail=MSG_SWITCH)
            # 템플릿 화면과 같은 절차 — 발행 안 한 수정이 있으면 409, 내 콘텐츠는 유지
            await template_service.apply_template(db, tenant_id, template.id, user.id)

        await _backup(db, tenant_id, user, [p["key"] for p in pages])
        ai_start._log(db, tenant_id, user, ai_start.ACTION_BUILD, 0)
        await db.commit()
        job = {
            "request_id": str(request.request_id),
            "template_code": template.code,
            "template_name": template.name,
            "switched": switched,
            "brief": request.brief.model_dump(),
            "answers": [a.model_dump() for a in request.answers],
            "photos": request.photos,
            "pages": pages,
        }
        await _save(tenant_id, job)
        await (await get_redis()).setex(
            _current_key(tenant_id), JOB_TTL, str(request.request_id)
        )
        return await _view(db, tenant_id, job)
    finally:
        await _unlock(lock)


async def current(db: AsyncSession, tenant_id: uuid.UUID) -> BuildJob | None:
    """마지막 [초안 만들기] 작업 — 없거나 기록이 지났으면 None"""
    raw = await (await get_redis()).get(_current_key(tenant_id))
    if not raw:
        return None
    try:
        request_id = uuid.UUID(str(raw))
    except ValueError:
        return None
    job = await _load(tenant_id, request_id)
    return None if job is None else await _view(db, tenant_id, job)


async def status_of(
    db: AsyncSession, tenant_id: uuid.UUID, request_id: uuid.UUID
) -> BuildJob:
    job = await _load(tenant_id, request_id)
    if job is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail=MSG_NO_JOB)
    return await _view(db, tenant_id, job)


# ─── 페이지 하나 ──────────────────────────────────────────────────


def _text_fields(settings: dict[str, Any]) -> dict[str, str]:
    """AI 에 보낼 글 칸 — 글자 칸 중 링크 · 사진 · 사실 칸은 빼고"""
    out: dict[str, str] = {}
    for key, value in settings.items():
        if not isinstance(value, str) or not value.strip() or len(value) > VALUE_MAX:
            continue
        if _SKIP_KEY.search(key) or _FACT_KEY.search(key):
            continue
        if value.startswith(("#", "/", "http://", "https://")):
            continue
        out[key] = value
    return out


def _fact_keys(settings: dict[str, Any]) -> list[str]:
    """사실 칸 — 칸 이름이 사실이거나, 목록(메뉴 · 요금표) 항목에 사실 칸이 있는 목록"""
    out = []
    for key, value in settings.items():
        if _FACT_KEY.search(key):
            out.append(key)
        elif isinstance(value, list) and any(
            isinstance(item, dict) and any(_FACT_KEY.search(k) for k in item)
            for item in value
        ):
            out.append(key)
    return sorted(out)


def _sample_blocks(code: str, page: dict) -> list[dict]:
    sample = load_sample(code).get("pages") or {}
    out = []
    for ref in page["refs"]:
        key, _, index = ref.rpartition(":")
        item = (sample.get(key) or [])[int(index)]
        out.append({"ref": ref, "item": item})
    return out


def _page_json(page: dict, blocks: list[dict]) -> str:
    rows = []
    for i, block in enumerate(blocks, 1):
        item = block["item"]
        fields = _text_fields(item.get("settings") or {})
        if fields:
            rows.append(
                {
                    "block": f"b{i}",
                    "type": item["section_type"],
                    "name": item.get("label") or item["section_type"],
                    "fields": fields,
                }
            )
    return json.dumps({"page": page["title"], "blocks": rows}, ensure_ascii=False)


def parse_texts(
    content: str, blocks: list[dict]
) -> tuple[dict[int, dict[str, str]], dict[int, set[str]]]:
    """모델 답 → (블록 순서 → 바꾼 글, 블록 순서 → 확인 필요 칸).

    받은 칸만, 길이 제한."""
    parsed = ai_start._json(content)
    raw_blocks = parsed.get("blocks")
    if not isinstance(raw_blocks, dict):
        raise ValueError("블록 글이 없어요.")
    texts: dict[int, dict[str, str]] = {}
    review: dict[int, set[str]] = {}
    for i, block in enumerate(blocks):
        alias = f"b{i + 1}"
        allowed = _text_fields(block["item"].get("settings") or {})
        changed = raw_blocks.get(alias)
        if isinstance(changed, dict):
            kept = {}
            for key, value in changed.items():
                if key not in allowed or not isinstance(value, str):
                    continue
                value = value.strip()
                limit = min(max(len(allowed[key]) * 2, 40), VALUE_MAX)
                if value and len(value) <= limit:
                    kept[key] = value
            if kept:
                texts[i] = kept
        marks = (parsed.get("review") or {}).get(alias)
        if isinstance(marks, list):
            review[i] = {m for m in marks if isinstance(m, str) and m in allowed}
    return texts, review


async def _ask_texts(job: dict, page: dict, blocks: list[dict]) -> tuple[Any, int]:
    brief = ai_start._brief(
        StartBrief.model_validate(job["brief"]),
        [StartAnswer.model_validate(a) for a in job["answers"]],
    )
    messages = build_start_page_messages(
        brief_json=brief, page_json=_page_json(page, blocks)
    )
    content, tokens = await ai_start._ask(messages)
    return parse_texts(content, blocks), tokens


async def _replace_page(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    code: str,
    page: dict,
    blocks: list[dict],
    texts: dict[int, dict[str, str]],
    review: dict[int, set[str]],
    photos: list[str],
    photo_start: int,
) -> int:
    """그 페이지 지금 블록을 초안에서 빼고 구성안 블록을 넣는다 — 넣은 블록 수"""
    now = datetime.now(UTC)
    rows = await db.execute(
        select(Section)
        .where(
            Section.tenant_id == tenant_id,
            Section.page_key == page["key"],
            Section.deleted_at.is_(None),
        )
        .options(selectinload(Section.settings))
    )
    for section in rows.scalars().all():
        if code_layout.drawable(section.section_type, section.template_code, code):
            section.deleted_at = now
            section.updated_at = now

    photo = photo_start
    for order, block in enumerate(blocks):
        item = block["item"]
        settings = dict(item.get("settings") or {})
        layout = settings.get("layout")
        section_id = uuid.uuid4()
        # 사실 칸 · AI 가 모르겠다고 한 칸은 늘 확인 필요 (14.5) — 못 집으면 블록 전체
        marks = set(review.get(order, set())) | set(_fact_keys(settings))
        if block["ref"] in page["review"] and not marks:
            marks = {REVIEW_ALL}
        db.add(
            Section(
                id=section_id,
                tenant_id=tenant_id,
                section_type=item["section_type"],
                label=item.get("label") or item["section_type"],
                display_order=order,
                is_active=True,
                page_key=page["key"],
                template_code=code_layout.section_code(
                    item["section_type"],
                    code,
                    layout if isinstance(layout, str) else None,
                ),
                style={"review": sorted(marks)} if marks else {},
                created_at=now,
                updated_at=now,
            )
        )
        changed = texts.get(order, {})
        for key, raw in settings.items():
            is_photo = (
                photos
                and isinstance(raw, str)
                and _IMAGE_KEY.search(key)
                and raw.startswith(("/", "http"))
            )
            if key in changed:
                value: Any = changed[key]
            elif is_photo:
                value = photos[photo % len(photos)]
                photo += 1
            else:
                value = resolve_sample_value(raw)
            is_json = not isinstance(value, str)
            db.add(
                SectionSetting(
                    id=uuid.uuid4(),
                    tenant_id=tenant_id,
                    section_id=section_id,
                    field_key=key,
                    field_value=json.dumps(value, ensure_ascii=False)
                    if is_json
                    else value,
                    value_type="JSON" if is_json else "STRING",
                    # AI 가 쓴 글 · 고객 사진은 예시가 아니다
                    is_sample=key not in changed and not is_photo,
                    created_at=now,
                    updated_at=now,
                )
            )
    await db.flush()
    return len(blocks)


async def build_page(
    db: AsyncSession,
    tenant_id: uuid.UUID,
    user: User,
    request_id: uuid.UUID,
    page_key: str,
) -> BuildJob:
    """구성안 페이지 하나 — 이미 만든 페이지면 그대로 돌려준다 (다시 불러도 한 번만)"""
    job = await _load(tenant_id, request_id)
    if job is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail=MSG_NO_JOB)
    index = next((i for i, p in enumerate(job["pages"]) if p["key"] == page_key), None)
    if index is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail=MSG_NO_JOB)
    page = job["pages"][index]
    if page["status"] == "done":
        return await _view(db, tenant_id, job)
    lock = f"{_job_key(tenant_id, request_id)}:{page_key}:lock"
    if not await _lock(lock):
        raise HTTPException(status.HTTP_409_CONFLICT, detail=MSG_BUSY)
    try:
        code = job["template_code"]
        if await code_layout.current_code(db, tenant_id) != code:
            raise HTTPException(status.HTTP_409_CONFLICT, detail=MSG_CHANGED)
        await ai_service.ensure_not_abusing(tenant_id)
        blocks = _sample_blocks(code, page)
        try:
            (texts, review), tokens = await _ask_texts(job, page, blocks)
        except Exception:  # noqa: BLE001 - 시간 초과 · 모델 장애 · 형식 오류
            logger.warning(
                "AI 처음 만들기 페이지 실패 page=%s", page_key, exc_info=True
            )
            page.update(status="failed", message=MSG_PAGE_FAILED)
            await _save(tenant_id, job)
            return await _view(db, tenant_id, job)
        await _replace_page(
            db,
            tenant_id,
            code,
            page,
            blocks,
            texts,
            review,
            job.get("photos") or [],
            index,
        )
        ai_start._log(db, tenant_id, user, ai_start.ACTION_PAGE, tokens)
        await db.commit()
        page.update(status="done", message=None)
        await _save(tenant_id, job)
        return await _view(db, tenant_id, job)
    finally:
        await _unlock(lock)


__all__ = [
    "BACKUP_MEMO",
    "REVIEW_ALL",
    "build_page",
    "current",
    "parse_texts",
    "start",
    "status_of",
]
