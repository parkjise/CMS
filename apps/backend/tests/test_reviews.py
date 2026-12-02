"""검토 요청 · 승인 · 반려 · 의견 · 이력, 공개본 · 새 초안 분리 (T-287, V3-23)."""

# ruff: noqa: F811 (픽스처 인자)

import uuid

import pytest
from httpx import AsyncClient

from app.services import site_cache
from tests.test_content_history import ITEMS, _item, _type
from tests.test_content_types import _sql, contents_on  # noqa: F401 (픽스처)
from tests.test_team_roles import _approval, _member

REVIEWS = "/api/v1/reviews"


@pytest.fixture(autouse=True)
def no_purge(monkeypatch) -> None:
    async def fake_purge(_db, _tenant_id):
        return True

    monkeypatch.setattr(site_cache, "purge_site", fake_purge)


@pytest.fixture
async def team(client: AsyncClient, auth_headers: dict, contents_on: dict):
    """승인 흐름 켠 사업체 + 작성자 · 검토자 · 발행자."""
    await _approval(client, auth_headers, True)
    yield {
        "tenant": contents_on,
        "editor": await _member(client, auth_headers, contents_on, "TENANT_EDITOR"),
        "reviewer": await _member(client, auth_headers, contents_on, "TENANT_REVIEWER"),
        "publisher": await _member(
            client, auth_headers, contents_on, "TENANT_PUBLISHER"
        ),
    }


async def _public_titles(client: AsyncClient, slug: str, type_id: str) -> list[str]:
    resp = await client.get(f"/api/public/site/{slug}/content-types/{type_id}/items")
    assert resp.status_code == 200, resp.text
    return [i["title"] for i in resp.json()["data"]]


async def _request(client, headers, item_id: str, memo: str = "봐 주세요"):
    return await client.post(
        REVIEWS,
        headers=headers,
        json={"target_kind": "content_item", "target_key": item_id, "memo": memo},
    )


class TestDraftSeparation:
    async def test_published_copy_stays_until_publish(
        self, client: AsyncClient, auth_headers: dict, team: dict
    ):
        slug = team["tenant"]["slug"]
        t = await _type(client, auth_headers)
        item = await _item(client, auth_headers, t["id"], title="공개 제목")
        edited = await client.patch(
            f"{ITEMS}/{item['id']}",
            headers=team["editor"]["headers"],
            json={"title": "새 초안 제목"},
        )
        assert edited.status_code == 200, edited.text
        assert edited.json()["data"]["has_draft"] is True
        assert edited.json()["data"]["title"] == "새 초안 제목"
        # 홈페이지는 공개본 그대로
        assert await _public_titles(client, slug, t["id"]) == ["공개 제목"]

        blocked = await client.post(
            f"{ITEMS}/{item['id']}/publish", headers=team["editor"]["headers"]
        )
        assert blocked.status_code == 403
        done = await client.post(
            f"{ITEMS}/{item['id']}/publish", headers=team["publisher"]["headers"]
        )
        assert done.status_code == 200, done.text
        assert done.json()["data"]["has_draft"] is False
        assert await _public_titles(client, slug, t["id"]) == ["새 초안 제목"]


class TestContentReview:
    async def test_request_approve_publish_with_history(
        self, client: AsyncClient, auth_headers: dict, team: dict
    ):
        slug = team["tenant"]["slug"]
        t = await _type(client, auth_headers)
        item = await _item(client, auth_headers, t["id"], title="공개 제목")
        nothing = await _request(client, team["editor"]["headers"], item["id"])
        assert nothing.status_code == 409
        await client.patch(
            f"{ITEMS}/{item['id']}",
            headers=team["editor"]["headers"],
            json={"title": "고친 제목", "summary": "새 요약"},
        )
        resp = await _request(client, team["editor"]["headers"], item["id"])
        assert resp.status_code == 201, resp.text
        req = resp.json()["data"]
        assert req["status"] == "pending" and req["target_label"] == "고친 제목"
        assert [(d["label"], d["before"], d["after"]) for d in req["diff"]["fields"]][
            :2
        ] == [("제목", "공개 제목", "고친 제목"), ("요약", "", "새 요약")]
        # 작성자는 승인할 수 없고(검토 권한 없음), 같은 대상 두 번 요청은 409
        assert req["can_approve"] is False
        assert (
            await _request(client, team["editor"]["headers"], item["id"])
        ).status_code == 409
        not_reviewer = await client.post(
            f"{REVIEWS}/{req['id']}/approve",
            headers=team["editor"]["headers"],
            json={},
        )
        assert not_reviewer.status_code == 403

        comment = await client.post(
            f"{REVIEWS}/{req['id']}/comments",
            headers=team["reviewer"]["headers"],
            json={"body": "요약을 조금 더 길게요"},
        )
        assert comment.status_code == 200
        # 검토자는 승인까지, 발행은 못 한다 (승인 흐름)
        approve_publish = await client.post(
            f"{REVIEWS}/{req['id']}/approve",
            headers=team["reviewer"]["headers"],
            json={"comment": "좋아요", "publish": True},
        )
        assert approve_publish.status_code == 403
        approved = await client.post(
            f"{REVIEWS}/{req['id']}/approve",
            headers=team["reviewer"]["headers"],
            json={"comment": "좋아요"},
        )
        assert approved.json()["data"]["status"] == "approved"
        assert await _public_titles(client, slug, t["id"]) == ["공개 제목"]

        published = await client.post(
            f"{REVIEWS}/{req['id']}/publish", headers=team["publisher"]["headers"]
        )
        assert published.status_code == 200, published.text
        data = published.json()["data"]
        assert data["status"] == "published"
        assert [e["action"] for e in data["events"]] == [
            "request",
            "comment",
            "approve",
            "publish",
        ]
        assert data["events"][1]["body"] == "요약을 조금 더 길게요"
        assert await _public_titles(client, slug, t["id"]) == ["고친 제목"]

        listed = (
            await client.get(
                REVIEWS,
                headers=team["editor"]["headers"],
                params={"target_kind": "content_item", "target_key": item["id"]},
            )
        ).json()["data"]
        assert listed["counts"]["published"] == 1
        assert listed["items"][0]["requested_by"] == team["editor"]["email"]

    async def test_reject_needs_reason_and_allows_new_request(
        self, client: AsyncClient, auth_headers: dict, team: dict
    ):
        t = await _type(client, auth_headers)
        item = await _item(
            client, team["editor"]["headers"], t["id"], title="초안", status="DRAFT"
        )
        req = (await _request(client, team["editor"]["headers"], item["id"])).json()[
            "data"
        ]
        no_reason = await client.post(
            f"{REVIEWS}/{req['id']}/reject",
            headers=team["reviewer"]["headers"],
            json={"comment": " "},
        )
        assert no_reason.status_code == 400
        rejected = await client.post(
            f"{REVIEWS}/{req['id']}/reject",
            headers=team["reviewer"]["headers"],
            json={"comment": "사진이 없어요"},
        )
        assert rejected.json()["data"]["status"] == "rejected"
        again = await _request(client, team["editor"]["headers"], item["id"])
        assert again.status_code == 201
        # 요청한 사람 · 관리자만 취소
        other = await client.post(
            f"{REVIEWS}/{again.json()['data']['id']}/cancel",
            headers=team["reviewer"]["headers"],
        )
        assert other.status_code == 403
        cancelled = await client.post(
            f"{REVIEWS}/{again.json()['data']['id']}/cancel",
            headers=team["editor"]["headers"],
        )
        assert cancelled.json()["data"]["status"] == "cancelled"


class TestPageReview:
    async def test_page_draft_review_publishes_page(
        self, client: AsyncClient, auth_headers: dict, team: dict
    ):
        tenant_id = team["tenant"]["id"]
        await _sql(
            "INSERT INTO sections (id, tenant_id, section_type, label, display_order,"
            " page_key, is_active, created_at, updated_at)"
            " VALUES (:id, :t, 'INTRO', '새 안내', 0, 'home', true, now(), now())",
            {"id": str(uuid.uuid4()), "t": tenant_id},
        )
        resp = await client.post(
            REVIEWS,
            headers=team["editor"]["headers"],
            json={"target_kind": "page", "target_key": "home"},
        )
        assert resp.status_code == 201, resp.text
        req = resp.json()["data"]
        assert req["target_label"] == "홈"
        assert req["diff"]["layout"]["summary"]["added"] >= 1
        # 관리자는 자기 요청이 아니어도 승인하고 바로 발행
        done = await client.post(
            f"{REVIEWS}/{req['id']}/approve",
            headers=auth_headers,
            json={"publish": True},
        )
        assert done.status_code == 200, done.text
        assert done.json()["data"]["status"] == "published"
        again = await client.post(
            REVIEWS,
            headers=team["editor"]["headers"],
            json={"target_kind": "page", "target_key": "home"},
        )
        assert again.status_code == 409

    async def test_unknown_target(
        self, client: AsyncClient, auth_headers: dict, team: dict
    ):
        resp = await client.post(
            REVIEWS,
            headers=auth_headers,
            json={"target_kind": "page", "target_key": "nope"},
        )
        assert resp.status_code == 404
        missing = await client.get(f"{REVIEWS}/{uuid.uuid4()}", headers=auth_headers)
        assert missing.status_code == 404
