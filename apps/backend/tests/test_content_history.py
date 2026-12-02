"""본문 검색 · 일괄 분류 · 서버 자동저장 · 버전 이력 · 미리보기 · SEO (T-279, V3-15)."""

# ruff: noqa: F811 (픽스처 인자)

import uuid

from httpx import AsyncClient

from tests.test_content_section import _public, _save, _section
from tests.test_content_types import (
    _URL,
    _disable,
    _enable,
    _sql,
    contents_on,  # noqa: F401 (픽스처)
)
from tests.test_rls import tenant_b, tenant_b_headers  # noqa: F401 (픽스처)

ITEMS = "/api/v1/contents/items"
CATEGORIES = "/api/v1/contents/types/{}/categories"


async def _type(client: AsyncClient, headers: dict, key: str = "service") -> dict:
    resp = await client.post(
        _URL, headers=headers, json={"name": "서비스", "type_key": key}
    )
    assert resp.status_code == 201, resp.text
    t = resp.json()["data"]
    resp = await client.put(
        f"{_URL}/{t['id']}/fields",
        headers=headers,
        json={
            "fields": [
                {"label": "가격", "field_key": "price", "field_type": "TEXT"},
                {
                    "label": "구분",
                    "field_key": "kind",
                    "field_type": "SELECT",
                    "options": [{"value": "a", "label": "기본형"}],
                },
            ]
        },
    )
    assert resp.status_code == 200, resp.text
    t["fields"] = resp.json()["data"]["fields"]
    return t


def _body(text: str) -> list:
    return [{"type": "paragraph", "content": [{"type": "text", "text": text}]}]


async def _item(client: AsyncClient, headers: dict, type_id: str, **body) -> dict:
    payload = {"type_id": type_id, "title": "항목", "status": "PUBLISHED", **body}
    resp = await client.post(ITEMS, headers=headers, json=payload)
    assert resp.status_code == 201, resp.text
    return resp.json()["data"]


async def _versions(client: AsyncClient, headers: dict, item_id: str) -> dict:
    resp = await client.get(f"{ITEMS}/{item_id}/versions", headers=headers)
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]


class TestSearch:
    async def test_body_and_field_values_are_searched(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        t = await _type(client, auth_headers)
        await _item(client, auth_headers, t["id"], title="임플란트")
        await _item(
            client,
            auth_headers,
            t["id"],
            title="스케일링",
            body=_body("잇몸 관리와 임플란트 상담"),
        )
        await _item(
            client, auth_headers, t["id"], title="미백", data={"price": "임플란트 할인"}
        )
        await _item(client, auth_headers, t["id"], title="교정")

        resp = await client.get(f"{ITEMS}?q=임플란트", headers=auth_headers)
        found = {i["title"]: i["matched"] for i in resp.json()["data"]["items"]}
        assert found == {
            "임플란트": ["title"],
            "스케일링": ["body"],
            "미백": ["fields"],
        }
        # 칸 이름 · 서식 이름은 찾지 않는다
        for q in ("price", "paragraph"):
            resp = await client.get(f"{ITEMS}?q={q}", headers=auth_headers)
            assert resp.json()["data"]["total"] == 0
        # 검색하지 않으면 matched 는 비어 있다
        resp = await client.get(ITEMS, headers=auth_headers)
        assert all(i["matched"] == [] for i in resp.json()["data"]["items"])


class TestClassify:
    async def test_category_and_tags_in_bulk(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        t = await _type(client, auth_headers)
        other = await _type(client, auth_headers, "team")
        cat = await client.post(
            CATEGORIES.format(t["id"]), headers=auth_headers, json={"name": "치과"}
        )
        cat_id = cat.json()["data"]["id"]
        a = await _item(client, auth_headers, t["id"], tags=["인기", "신규"])
        b = await _item(client, auth_headers, t["id"])
        c = await _item(client, auth_headers, other["id"])
        old_tag = next(x["id"] for x in a["tags"] if x["name"] == "신규")

        resp = await client.post(
            f"{ITEMS}/classify",
            headers=auth_headers,
            json={
                "ids": [a["id"], b["id"], c["id"]],
                "change_category": True,
                "category_id": cat_id,
                "add_tags": ["추천"],
                "remove_tag_ids": [old_tag],
            },
        )
        assert resp.status_code == 200, resp.text
        assert resp.json()["data"] == {"changed": 2, "skipped": [c["id"]]}

        got = (await client.get(f"{ITEMS}/{a['id']}", headers=auth_headers)).json()[
            "data"
        ]
        assert got["category_id"] == cat_id
        assert sorted(x["name"] for x in got["tags"]) == ["인기", "추천"]
        # 바뀐 항목은 새 버전
        assert (await _versions(client, auth_headers, a["id"]))["versions"][0][
            "changed"
        ] == ["카테고리", "태그"]

        # 카테고리 빼기만
        resp = await client.post(
            f"{ITEMS}/classify",
            headers=auth_headers,
            json={"ids": [a["id"]], "change_category": True, "category_id": None},
        )
        assert resp.json()["data"]["changed"] == 1
        # 없는 카테고리
        resp = await client.post(
            f"{ITEMS}/classify",
            headers=auth_headers,
            json={
                "ids": [a["id"]],
                "change_category": True,
                "category_id": str(uuid.uuid4()),
            },
        )
        assert resp.status_code == 400
        assert resp.json()["error"]["field"] == "category_id"


class TestAutosave:
    async def test_autosave_keeps_live_content_and_is_offered(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        t = await _type(client, auth_headers)
        item = await _item(client, auth_headers, t["id"], title="원래 제목")
        draft = {"title": "고치는 중", "summary": "", "data": {"price": "1만"}}

        first = await client.put(
            f"{ITEMS}/{item['id']}/autosave", headers=auth_headers, json=draft
        )
        assert first.status_code == 200, first.text
        again = await client.put(
            f"{ITEMS}/{item['id']}/autosave",
            headers=auth_headers,
            json={**draft, "title": "고치는 중 2"},
        )
        # 이어서 자동저장하면 같은 줄을 고친다
        assert again.json()["data"]["version"] == first.json()["data"]["version"] == 2

        live = (await client.get(f"{ITEMS}/{item['id']}", headers=auth_headers)).json()
        assert live["data"]["title"] == "원래 제목"
        history = await _versions(client, auth_headers, item["id"])
        assert history["pending_autosave"]["data"]["title"] == "고치는 중 2"
        assert [v["source"] for v in history["versions"]] == ["autosave", "save"]
        assert history["versions"][1]["is_current"] is True

        # 버리면 다시 묻지 않는다
        resp = await client.delete(
            f"{ITEMS}/{item['id']}/autosave", headers=auth_headers
        )
        assert resp.status_code == 200
        assert (await _versions(client, auth_headers, item["id"]))[
            "pending_autosave"
        ] is None
        # 버린 뒤 자동저장은 새 줄
        third = await client.put(
            f"{ITEMS}/{item['id']}/autosave", headers=auth_headers, json=draft
        )
        assert third.json()["data"]["version"] == 3

        # 저장하면 자동저장보다 새 버전이 되어 더 묻지 않는다
        resp = await client.patch(
            f"{ITEMS}/{item['id']}", headers=auth_headers, json={"title": "저장"}
        )
        assert resp.status_code == 200
        history = await _versions(client, auth_headers, item["id"])
        assert history["pending_autosave"] is None
        assert history["versions"][0]["version"] == 4

    async def test_autosave_checks(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        t = await _type(client, auth_headers)
        item = await _item(client, auth_headers, t["id"])
        resp = await client.put(
            f"{ITEMS}/{item['id']}/autosave",
            headers=auth_headers,
            json={"title": "가" * 101},
        )
        assert resp.status_code == 400
        resp = await client.put(
            f"{ITEMS}/{item['id']}/autosave",
            headers=auth_headers,
            json={"data": {"price": "가" * 250_000}},
        )
        assert resp.status_code == 400
        resp = await client.put(
            f"{ITEMS}/{uuid.uuid4()}/autosave", headers=auth_headers, json={}
        )
        assert resp.status_code == 404
        assert (
            await client.put(f"{ITEMS}/{item['id']}/autosave", json={})
        ).status_code == 401


class TestVersions:
    async def test_compare_and_rollback(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        t = await _type(client, auth_headers)
        item = await _item(
            client,
            auth_headers,
            t["id"],
            title="처음",
            body=_body("첫 본문"),
            data={"price": "1만", "kind": "a"},
        )
        resp = await client.patch(
            f"{ITEMS}/{item['id']}",
            headers=auth_headers,
            json={"title": "둘째", "data": {"price": "2만"}},
        )
        assert resp.status_code == 200

        history = await _versions(client, auth_headers, item["id"])
        assert [v["version"] for v in history["versions"]] == [2, 1]
        assert history["versions"][0]["changed"] == ["제목", "가격"]
        assert history["versions"][0]["is_published"] is True

        detail = await client.get(
            f"{ITEMS}/{item['id']}/versions/1", headers=auth_headers
        )
        body = detail.json()["data"]
        assert body["can_rollback"] is True
        assert [(d["label"], d["before"], d["after"]) for d in body["diff"]] == [
            ("제목", "처음", "둘째"),
            ("가격", "1만", "2만"),
        ]

        resp = await client.post(
            f"{ITEMS}/{item['id']}/versions/1/rollback", headers=auth_headers
        )
        assert resp.status_code == 200, resp.text
        assert resp.json()["data"]["title"] == "처음"
        assert resp.json()["data"]["data"] == {"price": "1만", "kind": "a"}
        history = await _versions(client, auth_headers, item["id"])
        top = history["versions"][0]
        assert (top["version"], top["source"], top["is_current"]) == (
            3,
            "rollback",
            True,
        )
        assert top["memo"] == "버전 1에서 되돌림"
        # 지금과 같은 버전은 되돌릴 수 없다
        resp = await client.post(
            f"{ITEMS}/{item['id']}/versions/3/rollback", headers=auth_headers
        )
        assert resp.status_code == 409
        resp = await client.get(
            f"{ITEMS}/{item['id']}/versions/99", headers=auth_headers
        )
        assert resp.status_code == 404

    async def test_rollback_drops_values_that_no_longer_fit(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        t = await _type(client, auth_headers)
        item = await _item(
            client, auth_headers, t["id"], status="DRAFT", data={"kind": "a"}
        )
        await client.patch(
            f"{ITEMS}/{item['id']}",
            headers=auth_headers,
            json={"title": "둘째", "data": {"kind": ""}},
        )
        # 선택지 a 를 빼고 b 만 남긴다 (지금 값이 없어 막히지 않는다)
        resp = await client.put(
            f"{_URL}/{t['id']}/fields",
            headers=auth_headers,
            json={
                "fields": [
                    {
                        "id": next(
                            f["id"] for f in t["fields"] if f["field_key"] == "kind"
                        ),
                        "label": "구분",
                        "field_type": "SELECT",
                        "options": [{"value": "b", "label": "고급형"}],
                    }
                ]
            },
        )
        assert resp.status_code == 200, resp.text
        resp = await client.post(
            f"{ITEMS}/{item['id']}/versions/1/rollback", headers=auth_headers
        )
        assert resp.status_code == 200, resp.text
        assert resp.json()["data"]["data"] == {}
        top = (await _versions(client, auth_headers, item["id"]))["versions"][0]
        assert top["memo"] == "버전 1에서 되돌림 (맞지 않는 칸 비움: 구분)"

    async def test_autosave_version_cannot_be_rolled_back(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        t = await _type(client, auth_headers)
        item = await _item(client, auth_headers, t["id"])
        await client.put(
            f"{ITEMS}/{item['id']}/autosave",
            headers=auth_headers,
            json={"title": "자동"},
        )
        detail = await client.get(
            f"{ITEMS}/{item['id']}/versions/2", headers=auth_headers
        )
        assert detail.json()["data"]["can_rollback"] is False
        resp = await client.post(
            f"{ITEMS}/{item['id']}/versions/2/rollback", headers=auth_headers
        )
        assert resp.status_code == 400

    async def test_other_tenant_cannot_read_history(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,
        tenant_b: dict,  # noqa: F811
        tenant_b_headers: dict,  # noqa: F811
    ):
        t = await _type(client, auth_headers)
        item = await _item(client, auth_headers, t["id"])
        await _sql(
            "UPDATE tenants SET plan_type = 'STANDARD' WHERE id = :t",
            {"t": tenant_b["tenant_id"]},
        )
        await _enable(tenant_b["tenant_id"])
        try:
            for method, path in (
                ("get", f"{ITEMS}/{item['id']}/versions"),
                ("get", f"{ITEMS}/{item['id']}/versions/1"),
                ("post", f"{ITEMS}/{item['id']}/versions/1/rollback"),
                ("delete", f"{ITEMS}/{item['id']}/autosave"),
            ):
                resp = await getattr(client, method)(path, headers=tenant_b_headers)
                assert resp.status_code == 404, (path, resp.text)
            resp = await client.put(
                f"{ITEMS}/{item['id']}/autosave", headers=tenant_b_headers, json={}
            )
            assert resp.status_code == 404
        finally:
            await _disable(tenant_b["tenant_id"])


class TestPreview:
    async def test_preview_shows_unsaved_content_on_connected_page(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        t = await _type(client, auth_headers)
        saved = await _item(client, auth_headers, t["id"], title="공개 제목")
        await _item(client, auth_headers, t["id"], title="다른 항목")

        # 이 유형을 보여 주는 섹션이 없으면 409
        draft = {"type_id": t["id"], "item_id": saved["id"], "title": "고친 제목"}
        resp = await client.post(f"{ITEMS}/preview", headers=auth_headers, json=draft)
        assert resp.status_code == 409

        sid = await _section(contents_on["id"], "services")
        assert (
            await _save(client, auth_headers, sid, content_type=t["id"])
        ).status_code == 200
        resp = await client.post(
            f"{ITEMS}/preview",
            headers=auth_headers,
            json={**draft, "data": {"price": "3만", "kind": "없는 값"}},
        )
        assert resp.status_code == 200, resp.text
        token = resp.json()["data"]["token"]
        assert resp.json()["data"]["page_key"] == "services"

        items = (
            await client.get(_public(contents_on["slug"], t["id"], f"?draft={token}"))
        ).json()["data"]
        assert [(i["title"], i["is_preview"]) for i in items] == [
            ("고친 제목", True),
            ("다른 항목", False),
        ]
        # 쓰다 만 값(없는 선택지)은 빼고 보여 준다
        assert [f["value"] for f in items[0]["fields"]] == ["3만"]
        # 토큰 없이는 저장한 내용
        public = (await client.get(_public(contents_on["slug"], t["id"]))).json()
        assert public["data"][0]["title"] == "공개 제목"

        # 새 콘텐츠는 맨 앞에
        resp = await client.post(
            f"{ITEMS}/preview",
            headers=auth_headers,
            json={"type_id": t["id"], "title": "새 콘텐츠"},
        )
        token = resp.json()["data"]["token"]
        items = (
            await client.get(_public(contents_on["slug"], t["id"], f"?draft={token}"))
        ).json()["data"]
        assert items[0]["title"] == "새 콘텐츠"
        assert len(items) == 3

    async def test_preview_rejects_other_type_item(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        t = await _type(client, auth_headers)
        other = await _type(client, auth_headers, "team")
        item = await _item(client, auth_headers, other["id"])
        resp = await client.post(
            f"{ITEMS}/preview",
            headers=auth_headers,
            json={"type_id": t["id"], "item_id": item["id"], "title": "x"},
        )
        assert resp.status_code == 400


class TestSeo:
    async def test_seo_saved_cleaned_and_versioned(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        t = await _type(client, auth_headers)
        item = await _item(client, auth_headers, t["id"])
        # SEO 를 넣지 않은 저장은 버전 모양이 예전과 같다
        assert item["seo"] == {
            "title": "",
            "description": "",
            "image": None,
            "noindex": False,
        }
        resp = await client.patch(
            f"{ITEMS}/{item['id']}",
            headers=auth_headers,
            json={
                "seo": {
                    "title": "  검색 제목 ",
                    "description": "설명\n 두 줄",
                    "noindex": True,
                }
            },
        )
        assert resp.status_code == 200, resp.text
        assert resp.json()["data"]["seo"] == {
            "title": "검색 제목",
            "description": "설명 두 줄",
            "image": None,
            "noindex": True,
        }
        history = await _versions(client, auth_headers, item["id"])
        assert history["versions"][0]["changed"] == ["SEO"]

        too_long = await client.patch(
            f"{ITEMS}/{item['id']}",
            headers=auth_headers,
            json={"seo": {"title": "가" * 61}},
        )
        assert too_long.status_code == 400
        bad_image = await client.patch(
            f"{ITEMS}/{item['id']}",
            headers=auth_headers,
            json={"seo": {"image": "javascript:alert(1)"}},
        )
        assert bad_image.status_code == 400
        assert bad_image.json()["error"]["field"] == "seo.image"

        # 복제하면 SEO 도
        copy = await client.post(
            f"{ITEMS}/{item['id']}/duplicate", headers=auth_headers
        )
        assert copy.json()["data"]["seo"]["title"] == "검색 제목"
