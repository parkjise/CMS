"""예약 발행 · 시간대 · Celery 실행 (T-288, V3-24 · 원본 CM-07 ③)."""

# ruff: noqa: F811 (픽스처 인자)

import uuid
from datetime import UTC, datetime, timedelta
from zoneinfo import ZoneInfo

from httpx import AsyncClient

from app.services import schedule as schedule_service
from tests.test_content_history import ITEMS, _item, _type
from tests.test_content_types import _sql, contents_on  # noqa: F401 (픽스처)
from tests.test_reviews import REVIEWS, _public_titles, no_purge, team  # noqa: F401

SCHEDULES = "/api/v1/schedules"
SEOUL = ZoneInfo("Asia/Seoul")


def _local(delta: timedelta) -> str:
    """서울 시각(시간대 표시 없음) — 화면의 날짜 · 시각 입력과 같은 모양."""
    return (datetime.now(SEOUL) + delta).strftime("%Y-%m-%dT%H:%M:%S")


async def _schedule(client, headers, key: str, delta=timedelta(hours=1), **extra):
    return await client.post(
        SCHEDULES,
        headers=headers,
        json={
            "target_kind": extra.pop("kind", "content_item"),
            "target_key": key,
            "run_at": _local(delta),
            **extra,
        },
    )


async def _due_now(schedule_id: str) -> None:
    await _sql(
        "UPDATE scheduled_publications SET run_at = now() - interval '1 minute'"
        " WHERE id = :id",
        {"id": schedule_id},
    )


class TestCreate:
    async def test_rules_and_timezone(
        self, client: AsyncClient, auth_headers: dict, team: dict
    ):
        t = await _type(client, auth_headers)
        item = await _item(client, auth_headers, t["id"], title="공개")
        nothing = await _schedule(client, auth_headers, item["id"])
        assert nothing.status_code == 409
        await client.patch(
            f"{ITEMS}/{item['id']}",
            headers=team["editor"]["headers"],
            json={"title": "새 초안"},
        )
        # 승인 흐름에서 작성자는 예약 못 함
        assert (
            await _schedule(client, team["editor"]["headers"], item["id"])
        ).status_code == 403
        soon = await _schedule(client, auth_headers, item["id"], timedelta(seconds=10))
        assert soon.json()["error"]["field"] == "run_at"
        late = await _schedule(client, auth_headers, item["id"], timedelta(days=400))
        assert late.status_code == 400
        bad_tz = await _schedule(
            client, auth_headers, item["id"], timezone="Mars/Olympus"
        )
        assert bad_tz.json()["error"]["field"] == "timezone"

        resp = await _schedule(
            client, team["publisher"]["headers"], item["id"], timedelta(hours=2)
        )
        assert resp.status_code == 201, resp.text
        row = resp.json()["data"]
        assert row["status"] == "scheduled" and row["timezone_label"] == "한국 (KST)"
        run_at = datetime.fromisoformat(row["run_at"])
        expected = datetime.now(UTC) + timedelta(hours=2)
        assert abs((run_at - expected).total_seconds()) < 120
        assert row["run_at_local"] == run_at.astimezone(SEOUL).strftime(
            "%Y-%m-%d %H:%M"
        )
        dup = await _schedule(client, auth_headers, item["id"])
        assert dup.status_code == 409

        listed = (await client.get(SCHEDULES, headers=auth_headers)).json()["data"]
        assert listed["counts"]["scheduled"] == 1
        assert "Asia/Seoul" in listed["timezones"]

        cancelled = await client.post(
            f"{SCHEDULES}/{row['id']}/cancel", headers=auth_headers
        )
        assert cancelled.json()["data"]["status"] == "cancelled"
        again = await client.post(
            f"{SCHEDULES}/{row['id']}/cancel", headers=auth_headers
        )
        assert again.status_code == 409
        # 취소했으니 다시 예약할 수 있다
        assert (await _schedule(client, auth_headers, item["id"])).status_code == 201


class TestRun:
    async def test_due_schedule_publishes_and_closes_review(
        self, client: AsyncClient, auth_headers: dict, team: dict
    ):
        slug = team["tenant"]["slug"]
        t = await _type(client, auth_headers)
        item = await _item(client, auth_headers, t["id"], title="공개 제목")
        await client.patch(
            f"{ITEMS}/{item['id']}",
            headers=team["editor"]["headers"],
            json={"title": "예약 제목"},
        )
        review = await client.post(
            REVIEWS,
            headers=team["editor"]["headers"],
            json={"target_kind": "content_item", "target_key": item["id"]},
        )
        assert review.status_code == 201
        row = (
            await _schedule(client, team["publisher"]["headers"], item["id"])
        ).json()["data"]
        # 아직 시각 전이면 그대로
        assert await schedule_service.run_due() == {}
        assert await _public_titles(client, slug, t["id"]) == ["공개 제목"]

        await _due_now(row["id"])
        assert await schedule_service.run_due() == {"done": 1}
        assert await _public_titles(client, slug, t["id"]) == ["예약 제목"]
        done = (
            await client.get(SCHEDULES, headers=auth_headers, params={"state": "done"})
        ).json()["data"]["items"]
        assert done[0]["id"] == row["id"] and done[0]["executed_at"]
        closed = (
            await client.get(
                f"{REVIEWS}/{review.json()['data']['id']}", headers=auth_headers
            )
        ).json()["data"]
        assert closed["status"] == "published"
        assert closed["events"][-1]["body"] == "예약 발행"

    async def test_failures_keep_reason(
        self, client: AsyncClient, auth_headers: dict, team: dict
    ):
        t = await _type(client, auth_headers)
        item = await _item(client, auth_headers, t["id"], title="초안", status="DRAFT")
        row = (
            await _schedule(client, team["publisher"]["headers"], item["id"])
        ).json()["data"]
        # 예약한 사람이 그 사이 발행 권한을 잃으면 실패
        await client.patch(
            f"/api/v1/team/members/{team['publisher']['id']}",
            headers=auth_headers,
            json={"role": "TENANT_EDITOR"},
        )
        await _due_now(row["id"])
        assert await schedule_service.run_due() == {"failed": 1}
        failed = (
            await client.get(
                SCHEDULES, headers=auth_headers, params={"state": "failed"}
            )
        ).json()["data"]["items"][0]
        assert "발행 권한" in failed["result"]

        # 페이지는 발행 전 검사 그대로 — 필수 칸이 빈 섹션이면 실패
        await _sql(
            "INSERT INTO sections (id, tenant_id, section_type, label, display_order,"
            " page_key, is_active, created_at, updated_at)"
            " VALUES (:id, :t, 'TEXT', '빈 글', 0, 'home', true, now(), now())",
            {"id": str(uuid.uuid4()), "t": team["tenant"]["id"]},
        )
        page = (await _schedule(client, auth_headers, "home", kind="page")).json()[
            "data"
        ]
        await _due_now(page["id"])
        assert await schedule_service.run_due() == {"failed": 1}
        result = (
            await client.get(
                SCHEDULES,
                headers=auth_headers,
                params={"target_kind": "page", "target_key": "home"},
            )
        ).json()["data"]["items"][0]
        assert result["status"] == "failed" and "꼭 필요한 칸" in result["result"]
