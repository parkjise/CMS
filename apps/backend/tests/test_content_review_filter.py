"""콘텐츠 목록 [검토중] 탭 (T-292, 원본 CM-01) — 열린 검토 요청이 있는 콘텐츠."""

# ruff: noqa: F811 (픽스처 인자)

from httpx import AsyncClient

from tests.test_content_history import ITEMS, _item, _type
from tests.test_content_types import contents_on  # noqa: F401 (픽스처)
from tests.test_reviews import REVIEWS, _request, no_purge, team  # noqa: F401


async def test_in_review_filter(client: AsyncClient, auth_headers: dict, team: dict):
    t = await _type(client, auth_headers)
    asked = await _item(client, auth_headers, t["id"], title="검토 받는 글")
    await _item(client, auth_headers, t["id"], title="그냥 글")
    await client.patch(
        f"{ITEMS}/{asked['id']}",
        headers=team["editor"]["headers"],
        json={"title": "고친 제목"},
    )
    req = await _request(client, team["editor"]["headers"], asked["id"])
    assert req.status_code == 201, req.text

    listed = (
        await client.get(ITEMS, headers=auth_headers, params={"status": "IN_REVIEW"})
    ).json()["data"]
    assert [i["id"] for i in listed["items"]] == [asked["id"]]
    assert listed["counts"]["review"] == 1

    # 반려 · 취소되면 빠진다
    cancelled = await client.post(
        f"{REVIEWS}/{req.json()['data']['id']}/cancel",
        headers=team["editor"]["headers"],
    )
    assert cancelled.status_code == 200, cancelled.text
    after = (
        await client.get(ITEMS, headers=auth_headers, params={"status": "IN_REVIEW"})
    ).json()["data"]
    assert after["items"] == [] and after["counts"]["review"] == 0
    bad = await client.get(ITEMS, headers=auth_headers, params={"status": "NOPE"})
    assert bad.status_code in (400, 422)
