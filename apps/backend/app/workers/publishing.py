"""예약 발행 (T-288, CM-07 ③) — 1분마다 시각이 된 콘텐츠 · 페이지 예약을 발행."""

from app.services import schedule as schedule_service
from app.workers.celery_app import celery_app
from app.workers.runner import run_async


@celery_app.task(name="app.workers.publishing.run_scheduled_publications")
def run_scheduled_publications() -> dict:
    return run_async(schedule_service.run_due())
