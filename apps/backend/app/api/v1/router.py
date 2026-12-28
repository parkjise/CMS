from fastapi import APIRouter, Depends

from app.api.v1.endpoints import (
    ai,
    ai_center,
    analytics,
    announcements,
    audit_logs,
    auth,
    billing,
    boards,
    contents,
    dashboard,
    domain,
    edit,
    gallery,
    inquiries,
    notification_settings,
    notifications,
    pages,
    preferences,
    reviews,
    saved_designs,
    schedules,
    search_console,
    sections,
    seo,
    site_settings,
    sns,
    studio_commands,
    team,
    templates,
    tenant_features,
    transition_plans,
    upload,
)
from app.core.deps import (
    get_tenant_id,
    require_role_scope,
    require_tenant_active,
    require_tenant_write,
)

api_router = APIRouter()

# 테넌트 관리자 API 는 테넌트 계정만 (T-082-B) — 슈퍼 어드민 토큰(tenant_id 없음)은 403.
# 전에는 RLS 를 우회한 채 들어와 모든 테넌트 행이 섞여 500 (SNS · SEO 조회) 이 났다.
# 새 라우터도 이 목록에 넣으면 자동 적용. 예외: auth(로그인 자체),
# notifications(EventSource 라 ?token= 으로 직접 확인)
# 보기 전용 계정의 쓰기 차단(T-130) · 구독 중단 사업체 차단(T-134)도 여기서.
_tenant_only = [
    Depends(get_tenant_id),
    Depends(require_tenant_active),
    Depends(require_tenant_write),
    # 팀 역할 (T-286) — 작성자 · 검토자 · 발행자는 콘텐츠 · 페이지만
    Depends(require_role_scope),
]

api_router.include_router(auth.router)
api_router.include_router(notifications.router)
api_router.include_router(sections.router, dependencies=_tenant_only)
api_router.include_router(pages.router, dependencies=_tenant_only)
api_router.include_router(contents.router, dependencies=_tenant_only)
api_router.include_router(inquiries.router, dependencies=_tenant_only)
api_router.include_router(sns.router, dependencies=_tenant_only)
api_router.include_router(seo.router, dependencies=_tenant_only)
# 구글 서치 콘솔 (T-316) — 콜백은 구글이 돌려보내는 곳이라
# 로그인 토큰 없음 (state 로 확인)
api_router.include_router(search_console.router, dependencies=_tenant_only)
api_router.include_router(search_console.callback_router)
api_router.include_router(site_settings.router, dependencies=_tenant_only)
api_router.include_router(dashboard.router, dependencies=_tenant_only)
api_router.include_router(notification_settings.router, dependencies=_tenant_only)
api_router.include_router(edit.router, dependencies=_tenant_only)
api_router.include_router(analytics.router, dependencies=_tenant_only)
api_router.include_router(upload.router, dependencies=_tenant_only)
api_router.include_router(gallery.router, dependencies=_tenant_only)
api_router.include_router(boards.router, dependencies=_tenant_only)
api_router.include_router(boards.posts_router, dependencies=_tenant_only)
api_router.include_router(ai_center.router, dependencies=_tenant_only)
api_router.include_router(ai.router, dependencies=_tenant_only)
api_router.include_router(templates.router, dependencies=_tenant_only)
api_router.include_router(transition_plans.router, dependencies=_tenant_only)
api_router.include_router(tenant_features.router, dependencies=_tenant_only)
api_router.include_router(announcements.router, dependencies=_tenant_only)
api_router.include_router(billing.router, dependencies=_tenant_only)
api_router.include_router(domain.router, dependencies=_tenant_only)
api_router.include_router(preferences.router, dependencies=_tenant_only)
api_router.include_router(audit_logs.router, dependencies=_tenant_only)
api_router.include_router(team.router, dependencies=_tenant_only)
api_router.include_router(reviews.router, dependencies=_tenant_only)
api_router.include_router(schedules.router, dependencies=_tenant_only)
api_router.include_router(saved_designs.router, dependencies=_tenant_only)
api_router.include_router(studio_commands.router, dependencies=_tenant_only)


# 헬스체크 (인증 불필요)
@api_router.get("/health", tags=["system"])
async def health():
    return {"status": "ok"}
