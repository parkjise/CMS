"""확인 필요 — 공개 막기 · 칸 고치면 풀기 · [확인했어요] · 예약 막기 (T-396)."""

# ruff: noqa: F811 (픽스처 인자)

import json
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

from httpx import AsyncClient

from tests.test_page_history import _add, _check, _codes, _publish
from tests.test_pages import (
    _page_with_section,
    _public_title,
    _save_title,
    _sql,
    pages_on,  # noqa: F401 (픽스처)
)
from tests.test_rls import tenant_b, tenant_b_headers  # noqa: F401 (픽스처)
from tests.test_tenant_viewer import viewer_headers  # noqa: F401 (픽스처)

SECTIONS = "/api/v1/sections"


async def _mark(sid: str, marks: list[str]) -> None:
    await _sql(
        "UPDATE sections SET style = CAST(:s AS jsonb) WHERE id = :id",
        {"id": sid, "s": json.dumps({"review": marks, "pc": {}})},
    )


async def _marks(client: AsyncClient, headers: dict, sid: str) -> list[str] | None:
    """블록 응답에는 디자인 값이 없어 DB 에서 바로 본다."""
    rows = await _sql("SELECT style FROM sections WHERE id = :id", {"id": sid})
    return (rows[0][0] or {}).get("review")


class TestReview:
    async def test_marks_block_publish_until_fixed_or_confirmed(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        page, sid = await _page_with_section(client, auth_headers, pages_on["id"])
        tid = pages_on["id"]
        hours = await _add(
            tid,
            "about",
            "TEXT",
            {"section_title": "영업 안내", "body": "<p>매일 11시~22시</p>"},
            label="영업 안내 띠",
        )
        reviews = await _add(
            tid,
            "about",
            "TEXT",
            {"section_title": "손님 이야기", "body": "<p>맛있어요</p>"},
        )
        hidden = await _add(
            tid,
            "about",
            "TEXT",
            {"section_title": "숨김", "body": "<p>x</p>"},
            active=False,
        )
        await _mark(hours, ["body", "section_title"])
        await _mark(reviews, ["*"])
        await _mark(hidden, ["*"])

        # 숨긴 블록은 막지 않는다 — 남은 3곳만
        data = await _check(client, auth_headers, page["id"])
        assert _codes(data["errors"]) == ["REVIEW_NEEDED"] * 3
        by_field = {e["field_key"]: e for e in data["errors"]}
        assert by_field["body"]["section_label"] == "영업 안내 띠"
        assert "확인 필요" in by_field["body"]["message"]
        # 모르는 칸 이름(영어 열쇠)은 문구에 넣지 않는다
        assert "section_title" not in by_field["section_title"]["message"]
        assert by_field[None]["section_id"] == reviews
        await _save_title(client, auth_headers, sid, "고친 제목")
        blocked = await _publish(client, auth_headers)
        assert blocked.status_code == 400
        assert len(blocked.json()["error"]["details"]) == 3
        assert await _public_title(client, pages_on["slug"], sid) == "안녕하세요"

        # 칸을 고치면 그 칸만 풀린다 · 디자인 저장으로는 안 풀린다
        resp = await client.patch(
            f"{SECTIONS}/{hours}",
            headers=auth_headers,
            json={"settings": [{"field_key": "body", "field_value": "<p>화~일</p>"}]},
        )
        assert resp.status_code == 200, resp.text
        assert await _marks(client, auth_headers, hours) == ["section_title"]
        # 스튜디오 · 홈페이지 편집 모드의 한꺼번에 저장도 같다
        await _mark(hours, ["body", "section_title"])
        saved = await client.post(
            "/api/v1/edit/batch-save",
            headers=auth_headers,
            json={
                "changes": [
                    {"section_id": hours, "field": "body", "value": "화~일 11시"}
                ]
            },
        )
        assert saved.json()["data"]["saved_count"] == 1, saved.text
        assert await _marks(client, auth_headers, hours) == ["section_title"]
        await client.put(
            f"{SECTIONS}/{hours}/style", headers=auth_headers, json={"style": {}}
        )
        assert await _marks(client, auth_headers, hours) == ["section_title"]

        # 블록 전체(*)는 칸을 고쳐도 안 풀리고 [확인했어요]로만
        await client.patch(
            f"{SECTIONS}/{reviews}",
            headers=auth_headers,
            json={"settings": [{"field_key": "body", "field_value": "<p>최고</p>"}]},
        )
        assert await _marks(client, auth_headers, reviews) == ["*"]
        ok = await client.post(
            f"{SECTIONS}/{reviews}/review/confirm", headers=auth_headers, json={}
        )
        assert ok.status_code == 200, ok.text
        assert await _marks(client, auth_headers, reviews) is None
        one = await client.post(
            f"{SECTIONS}/{hours}/review/confirm",
            headers=auth_headers,
            json={"field_key": "section_title"},
        )
        assert one.status_code == 200
        assert await _marks(client, auth_headers, hours) is None

        assert (await _check(client, auth_headers, page["id"]))["errors"] == []
        assert (await _publish(client, auth_headers)).status_code == 200
        assert await _public_title(client, pages_on["slug"], sid) == "고친 제목"

    async def test_confirm_errors(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,
        tenant_b_headers: dict,
        viewer_headers: dict,
    ):
        _, sid = await _page_with_section(client, auth_headers, pages_on["id"])
        await _mark(sid, ["*"])
        url = f"{SECTIONS}/{sid}/review/confirm"
        other = await client.post(url, headers=tenant_b_headers, json={})
        assert other.status_code == 404
        viewer = await client.post(url, headers=viewer_headers, json={})
        assert viewer.status_code == 403
        assert (await client.post(url, json={})).status_code == 401
        empty = await client.post(url, headers=auth_headers, json={"field_key": ""})
        assert empty.status_code in (400, 422)
        assert await _marks(client, auth_headers, sid) == ["*"]
        # 표시가 없는 칸을 확인해도 그대로 200
        same = await client.post(url, headers=auth_headers, json={"field_key": "x"})
        assert same.status_code == 200
        assert await _marks(client, auth_headers, sid) == ["*"]

    async def test_schedule_blocked(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        _, sid = await _page_with_section(client, auth_headers, pages_on["id"])
        await _save_title(client, auth_headers, sid, "예약 제목")
        await _mark(sid, ["section_title"])
        run_at = (datetime.now(ZoneInfo("Asia/Seoul")) + timedelta(hours=1)).strftime(
            "%Y-%m-%dT%H:%M:%S"
        )
        body = {"target_kind": "page", "target_key": "about", "run_at": run_at}
        resp = await client.post("/api/v1/schedules", headers=auth_headers, json=body)
        assert resp.status_code == 400, resp.text
        assert "확인 필요 1곳" in resp.json()["error"]["message"]
        await client.post(
            f"{SECTIONS}/{sid}/review/confirm", headers=auth_headers, json={}
        )
        resp = await client.post("/api/v1/schedules", headers=auth_headers, json=body)
        assert resp.status_code == 201, resp.text
