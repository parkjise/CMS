"""구글 서치 콘솔 검색 데이터 받기 (T-316) — 매일, 연결된 사업체 모두."""

from app.db.session import set_super_admin_context
from app.workers.celery_app import celery_app
from app.workers.runner import run_async


@celery_app.task(name="app.workers.search_console.sync_search_console", bind=True)
def sync_search_console(self):
    """매일 05:20 — 한 사업체가 실패해도 나머지는 계속 (실패는 연결의 last_error)."""
    return run_async(_sync())


async def _sync() -> dict[str, int]:
    from app.db.session import AsyncSessionLocal
    from app.services.search_console import sync_all

    async with AsyncSessionLocal() as db:
        await set_super_admin_context(db)
        return await sync_all(db)
