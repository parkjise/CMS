from celery import Celery
from celery.schedules import crontab

from app.core.config import settings

celery_app = Celery(
    "cms",
    broker=settings.celery_broker_url,
    backend=settings.celery_result_backend,
    include=[
        "app.workers.ai_report",
        "app.workers.analytics",
        "app.workers.announcement",
        "app.workers.billing",
        "app.workers.domain",
        "app.workers.email",
        "app.workers.image",
        "app.workers.notification",
        "app.workers.publishing",
        "app.workers.scheduled",
        "app.workers.search_console",
    ],
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="Asia/Seoul",
    enable_utc=True,
    # 인증서 작업은 저장소를 쓸 수 있는 domain-worker 만 (T-137)
    task_routes={
        "app.workers.domain.issue_domain_certificate": {"queue": "domain"},
        "app.workers.domain.renew_domain_certificate": {"queue": "domain"},
        "app.workers.domain.delete_domain_certificate": {"queue": "domain"},
        "app.workers.domain.renew_expiring_ssl": {"queue": "domain"},
    },
    beat_schedule={
        "flush-analytics-every-hour": {
            "task": "app.workers.analytics.flush_analytics",
            "schedule": crontab(minute=0),  # 매시 정각
        },
        "cleanup-orphan-files-daily-3am": {
            "task": "app.workers.image.cleanup_orphan_files",
            "schedule": crontab(hour=3, minute=0),  # 매일 03:00 (Asia/Seoul)
        },
        "reset-monthly-notification-count": {
            "task": "app.workers.scheduled.reset_monthly_notification_count",
            "schedule": crontab(day_of_month=1, hour=0, minute=0),  # 매월 1일 00:00
        },
        "scrub-inquiry-client-info-daily-0215": {
            "task": "app.workers.scheduled.scrub_inquiry_client_info",
            "schedule": crontab(hour=2, minute=15),  # 매일 02:15 (90일 지난 IP · UA)
        },
        "cleanup-old-inquiries-daily-2am": {
            "task": "app.workers.scheduled.cleanup_old_inquiries",
            "schedule": crontab(hour=2, minute=0),  # 매일 02:00
        },
        "cleanup-old-analytics-daily-230am": {
            "task": "app.workers.scheduled.cleanup_old_analytics",
            "schedule": crontab(hour=2, minute=30),  # 매일 02:30
        },
        "cleanup-old-template-history-daily-3am": {
            "task": "app.workers.scheduled.cleanup_old_template_history",
            "schedule": crontab(hour=3, minute=30),  # 매일 03:30
        },
        "cleanup-expired-transition-plans-daily": {
            "task": "app.workers.scheduled.cleanup_expired_transition_plans",
            "schedule": crontab(hour=3, minute=45),  # 매일 03:45 (만료 7일 지난 전환안)
        },
        # 예약 발행 (T-288, CM-07 ③) — 콘텐츠 · 페이지
        "run-scheduled-publications-every-minute": {
            "task": "app.workers.publishing.run_scheduled_publications",
            "schedule": crontab(),  # 1분마다
        },
        "publish-scheduled-announcements-every-5min": {
            "task": "app.workers.announcement.publish_scheduled_announcements",
            "schedule": crontab(minute="*/5"),  # 5분마다 예약 공지 발행
        },
        # 구글 서치 콘솔 검색 데이터 (T-316)
        # 구글은 2~3일 늦게 확정 — 하루 한 번이면 충분
        "sync-search-console-daily-0520": {
            "task": "app.workers.search_console.sync_search_console",
            "schedule": crontab(hour=5, minute=20),
        },
        "purge-page-trash-daily-0440": {
            "task": "app.workers.scheduled.purge_page_trash",
            "schedule": crontab(
                hour=4, minute=40
            ),  # 매일 04:40 페이지 휴지통 30일 (T-242)
        },
        "purge-board-trash-daily-0430": {
            "task": "app.workers.scheduled.purge_board_trash",
            "schedule": crontab(hour=4, minute=30),  # 매일 04:30 휴지통 30일 지난 것
        },
        "release-due-policies-every-5min": {
            "task": "app.workers.scheduled.release_due_policies",
            "schedule": crontab(minute="*/5"),  # 5분마다 약관 · 정책 예약 시행 (T-224)
        },
        "release-scheduled-posts-every-5min": {
            "task": "app.workers.scheduled.release_scheduled_posts",
            "schedule": crontab(minute="*/5"),  # 5분마다 예약 게시글 캐시 비우기
        },
        "deactivate-expired-announcements-daily-4am": {
            "task": "app.workers.announcement.deactivate_expired_announcements",
            "schedule": crontab(hour=4, minute=0),  # 매일 04:00 만료 공지 비노출
        },
        # ── 정기결제 (T-097) ──────────────────────────────────────────────
        "process-monthly-billing-daily-0005": {
            "task": "app.workers.billing.process_monthly_billing",
            "schedule": crontab(hour=0, minute=5),  # 매일 00:05 결제일 구독 결제
        },
        "suspend-expired-subscriptions-daily-0010": {
            "task": "app.workers.billing.suspend_expired_subscriptions",
            "schedule": crontab(hour=0, minute=10),  # 매일 00:10 만료 구독 차단
        },
        "retry-billing-daily-0100": {
            "task": "app.workers.billing.retry_billing",
            "schedule": crontab(hour=1, minute=0),  # 매일 01:00 연체 재청구
        },
        "purge-inactive-tenants-daily-0315": {
            "task": "app.workers.billing.purge_inactive_tenants",
            "schedule": crontab(
                hour=3, minute=15
            ),  # 매일 03:15 해지 · 정지 사업체 파기
        },
        "delete-cancelled-tenant-data-daily-0300": {
            "task": "app.workers.billing.delete_cancelled_tenant_data",
            "schedule": crontab(hour=3, minute=0),  # 매일 03:00 해지 30일 경과 삭제
        },
        "check-expiring-subscriptions-daily-0900": {
            "task": "app.workers.billing.check_expiring_subscriptions",
            "schedule": crontab(hour=9, minute=0),  # 매일 09:00 만료 예정 알림
        },
        # ── 무료 체험 (T-099) ─────────────────────────────────────────────
        "process-trial-expirations-daily-0015": {
            "task": "app.workers.billing.process_trial_expirations",
            "schedule": crontab(hour=0, minute=15),  # 매일 00:15 체험 종료 처리
        },
        "notify-trial-ending-daily-0900": {
            "task": "app.workers.billing.notify_trial_ending",
            "schedule": crontab(hour=9, minute=0),  # 매일 09:00 체험 D-3 알림
        },
        # ── AI 월간 리포트 (T-073-A) ──────────────────────────────────────
        "generate-monthly-reports-0600": {
            "task": "app.workers.ai_report.generate_monthly_reports",
            "schedule": crontab(day_of_month=1, hour=6, minute=0),  # 매월 1일 06:00
        },
        # ── 커스텀 도메인 (T-100) ─────────────────────────────────────────
        "renew-expiring-ssl-daily-0345": {
            "task": "app.workers.domain.renew_expiring_ssl",
            "schedule": crontab(hour=3, minute=45),  # 매일 03:45 SSL D-30 갱신
        },
    },
)
