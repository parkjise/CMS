from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.deps import get_current_user, get_db_with_rls, get_tenant_id
from app.models.tenant import Tenant
from app.models.user import User
from app.schemas.common import ApiResponse
from app.schemas.floating import (
    FloatingDraftUpdate,
    FloatingPublishResponse,
    FloatingView,
)
from app.schemas.popup import (
    PopupCreate,
    PopupOrderUpdate,
    PopupResponse,
    PopupUpdate,
)
from app.schemas.saved_styles import SavedStylesUpdate, SavedStylesView
from app.schemas.site import (
    MenuResponse,
    MenuTreeUpdate,
    PolicyAdminDocument,
    PolicyAdminResponse,
    PolicyDraftUpdate,
    PolicyKind,
    PolicyPublish,
    PolicyVersionDocument,
    SiteSettingsResponse,
    SiteSettingsUpdate,
)
from app.schemas.site_locale import SiteLocalesUpdate, SiteLocalesView
from app.services import floating as floating_service
from app.services import popup as popup_service
from app.services import saved_styles as saved_styles_service
from app.services import site_locale
from app.services import site_policy as policy_service
from app.services import site_settings as site_settings_service
from app.services import team as team_service

# 사업체 공통 정보 (T-036-A, 기획서 AD-02-A 공통 설정)
router = APIRouter(prefix="/site-settings", tags=["site-settings"])


@router.get("", response_model=ApiResponse[SiteSettingsResponse | None])
async def get_site_settings(
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
):
    setting = await site_settings_service.get_site_settings(db)
    return ApiResponse.ok(
        SiteSettingsResponse.model_validate(setting) if setting else None
    )


@router.put("", response_model=ApiResponse[SiteSettingsResponse])
async def update_site_settings(
    body: SiteSettingsUpdate,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    setting = await site_settings_service.update_site_settings(db, tenant_id, body)
    return ApiResponse.ok(SiteSettingsResponse.model_validate(setting))


# ── 상단 메뉴 (T-036-B) ────────────────────────────────────────────────


@router.get("/locales", response_model=ApiResponse[SiteLocalesView])
async def get_locales(
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """사이트 언어 (T-284, CM-08) — 언어마다 켰는지 · 언어 홈 · 페이지 수."""
    return ApiResponse.ok(
        SiteLocalesView.model_validate(await site_locale.view(db, tenant_id))
    )


@router.put("/locales", response_model=ApiResponse[SiteLocalesView])
async def update_locales(
    body: SiteLocalesUpdate,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """켤 언어 — 새로 켠 언어는 언어 홈(숨김)을 만든다. 스위치가 꺼져 있으면 403,
    기본 언어 페이지가 언어 주소(/en …)를 쓰고 있으면 409."""
    view = await site_locale.update(db, tenant_id, body.locales, current_user.id)
    return ApiResponse.ok(SiteLocalesView.model_validate(view))


@router.get("/menu", response_model=ApiResponse[MenuResponse])
async def get_menu(
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    return ApiResponse.ok(await site_settings_service.get_menu(db, tenant_id))


@router.put("/menu", response_model=ApiResponse[MenuResponse])
async def update_menu(
    body: MenuTreeUpdate,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    try:
        menu = await site_settings_service.update_menu(db, tenant_id, body)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    return ApiResponse.ok(menu)


@router.delete("/menu", response_model=ApiResponse[MenuResponse])
async def reset_menu(
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """지금 템플릿의 메뉴를 기본값으로 되돌린다 (T-223)"""
    return ApiResponse.ok(await site_settings_service.reset_menu(db, tenant_id))


# ── 이용약관 · 개인정보처리방침 (T-200) ─────────────────────────────────────


async def _tenant(db: AsyncSession, tenant_id: UUID) -> Tenant:
    tenant = await db.get(Tenant, tenant_id)
    if tenant is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    return tenant


def _policy_error(e: policy_service.PolicyError) -> HTTPException:
    codes = {404: "NOT_FOUND", 409: "CONFLICT"}
    if e.status in codes:
        return HTTPException(status_code=e.status, detail=e.message)
    return HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=e.message)


@router.get("/policies", response_model=ApiResponse[PolicyAdminResponse])
async def get_policies(
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """두 문서 — 공개본(없으면 기본 문안) · 작업 중 버전 · 버전 이력 (T-224)."""
    tenant = await _tenant(db, tenant_id)
    return ApiResponse.ok(await policy_service.get_policies(db, tenant))


@router.post("/policies/{kind}/draft", response_model=ApiResponse[PolicyAdminDocument])
async def create_policy_draft(
    kind: PolicyKind,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """새 버전 — 공개본(없으면 기본 문안)을 복사한 초안."""
    tenant = await _tenant(db, tenant_id)
    try:
        doc = await policy_service.create_draft(db, tenant, kind, current_user.id)
    except policy_service.PolicyError as e:
        raise _policy_error(e) from e
    return ApiResponse.ok(doc)


@router.put("/policies/{kind}/draft", response_model=ApiResponse[PolicyAdminDocument])
async def update_policy_draft(
    kind: PolicyKind,
    data: PolicyDraftUpdate,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    tenant = await _tenant(db, tenant_id)
    try:
        doc = await policy_service.update_draft(
            db, tenant, kind, data.body, data.summary
        )
    except policy_service.PolicyError as e:
        raise _policy_error(e) from e
    return ApiResponse.ok(doc)


@router.post(
    "/policies/{kind}/publish", response_model=ApiResponse[PolicyAdminDocument]
)
async def publish_policy(
    kind: PolicyKind,
    data: PolicyPublish,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """바로 공개 또는 시행일 예약."""
    tenant = await _tenant(db, tenant_id)
    try:
        doc = await policy_service.publish(db, tenant, kind, data.effective_at)
    except policy_service.PolicyError as e:
        raise _policy_error(e) from e
    return ApiResponse.ok(doc)


@router.post(
    "/policies/{kind}/cancel-schedule",
    response_model=ApiResponse[PolicyAdminDocument],
)
async def cancel_policy_schedule(
    kind: PolicyKind,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """예약 취소 — 초안으로 돌아간다."""
    tenant = await _tenant(db, tenant_id)
    try:
        doc = await policy_service.cancel_schedule(db, tenant, kind)
    except policy_service.PolicyError as e:
        raise _policy_error(e) from e
    return ApiResponse.ok(doc)


@router.get(
    "/policies/{kind}/versions/{version}",
    response_model=ApiResponse[PolicyVersionDocument],
)
async def get_policy_version(
    kind: PolicyKind,
    version: int,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """버전 이력에서 본문 보기 — 초안 · 예약 포함."""
    tenant = await _tenant(db, tenant_id)
    doc = await policy_service.get_version(db, tenant, kind, version, public=False)
    if doc is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="NOT_FOUND")
    return ApiResponse.ok(doc)


# ── 홈페이지 팝업 (T-299) ───────────────────────────────────────────────


def _popup_error(e: popup_service.PopupError) -> HTTPException:
    return HTTPException(status_code=e.status, detail=e.message)


@router.get("/popups", response_model=ApiResponse[list[PopupResponse]])
async def list_popups(
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    popups = await popup_service.list_popups(db, tenant_id)
    return ApiResponse.ok([PopupResponse.model_validate(p) for p in popups])


@router.post(
    "/popups",
    response_model=ApiResponse[PopupResponse],
    status_code=status.HTTP_201_CREATED,
)
async def create_popup(
    body: PopupCreate,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    try:
        popup = await popup_service.create_popup(db, tenant_id, body)
    except popup_service.PopupError as e:
        raise _popup_error(e)
    return ApiResponse.ok(PopupResponse.model_validate(popup))


@router.put("/popups/order", response_model=ApiResponse[list[PopupResponse]])
async def reorder_popups(
    body: PopupOrderUpdate,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    try:
        popups = await popup_service.reorder_popups(db, tenant_id, body.ids)
    except popup_service.PopupError as e:
        raise _popup_error(e)
    return ApiResponse.ok([PopupResponse.model_validate(p) for p in popups])


@router.put("/popups/{popup_id}", response_model=ApiResponse[PopupResponse])
async def update_popup(
    popup_id: UUID,
    body: PopupUpdate,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    try:
        popup = await popup_service.update_popup(db, tenant_id, popup_id, body)
    except popup_service.PopupError as e:
        raise _popup_error(e)
    return ApiResponse.ok(PopupResponse.model_validate(popup))


@router.delete("/popups/{popup_id}", response_model=ApiResponse[None])
async def delete_popup(
    popup_id: UUID,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    try:
        await popup_service.delete_popup(db, tenant_id, popup_id)
    except popup_service.PopupError as e:
        raise _popup_error(e)
    return ApiResponse.ok(None)


# ── 떠 있는 요소 위치 (T-379, 스튜디오 기획 5장 · 7장) ──────────────────────


def _floating_error(e: floating_service.FloatingError) -> HTTPException:
    return HTTPException(status_code=e.status, detail=e.message)


@router.get("/floating", response_model=ApiResponse[FloatingView])
async def get_floating(
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """스튜디오가 그릴 위치 (초안 우선) · 공개본 · 초안 여부."""
    return ApiResponse.ok(await floating_service.get_view(db, tenant_id))


@router.put("/floating", response_model=ApiResponse[FloatingView])
async def save_floating_draft(
    body: FloatingDraftUpdate,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """옮긴 위치를 초안으로 — [공개] 전까지 홈페이지는 그대로."""
    try:
        view = await floating_service.save_draft(db, tenant_id, body)
    except floating_service.FloatingError as e:
        raise _floating_error(e)
    return ApiResponse.ok(view)


@router.delete("/floating/draft", response_model=ApiResponse[FloatingView])
async def discard_floating_draft(
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    return ApiResponse.ok(await floating_service.discard_draft(db, tenant_id))


@router.post("/floating/publish", response_model=ApiResponse[FloatingPublishResponse])
async def publish_floating(
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """초안을 홈페이지에 — 승인 흐름이면 발행자 · 관리자만 (403 PUBLISH_FORBIDDEN)."""
    await team_service.ensure_can_publish(db, current_user)
    changed = await floating_service.publish(db, tenant_id)
    return ApiResponse.ok(FloatingPublishResponse(changed=changed))


# ── 저장한 스타일 (T-414, 스튜디오 기획 16.3) ──────────────────────────────
# 발행 · 버리기는 떠 있는 요소와 같이 (/floating/publish · /floating/draft)


@router.get("/saved-styles", response_model=ApiResponse[SavedStylesView])
async def get_saved_styles(
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """스튜디오가 그릴 값(초안 우선) · 공개본 · 쓰는 곳 수.

    아직 안 만들었으면 styles 가 null.
    """
    return ApiResponse.ok(await saved_styles_service.get_view(db, tenant_id))


@router.put("/saved-styles", response_model=ApiResponse[SavedStylesView])
async def save_saved_styles(
    body: SavedStylesUpdate,
    db: AsyncSession = Depends(get_db_with_rls),
    current_user: User = Depends(get_current_user),
    tenant_id: UUID = Depends(get_tenant_id),
):
    """고친 값을 초안으로 — [발행] 전까지 홈페이지는 그대로."""
    return ApiResponse.ok(await saved_styles_service.save_draft(db, tenant_id, body))
