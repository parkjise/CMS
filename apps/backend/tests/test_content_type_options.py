"""콘텐츠 유형 복제 · 켜기/끄기 · 서식 글 칸 (T-277, 계획서 v2.0 V3-13 · 원본 CM-03)."""

import uuid

from httpx import AsyncClient

from tests.test_content_section import _public, _save, _section
from tests.test_content_types import (
    _URL,
    _add_item,
    _sql,
    contents_on,  # noqa: F401 (픽스처)
)
from tests.test_rls import tenant_b, tenant_b_headers  # noqa: F401 (픽스처)

ITEMS = "/api/v1/contents/items"

RICH = [
    {
        "type": "paragraph",
        "content": [
            {"type": "text", "text": "굵은 ", "marks": [{"type": "bold"}]},
            {"type": "text", "text": "글"},
        ],
    }
]


async def _type(client: AsyncClient, headers: dict, key: str = "svc") -> dict:
    resp = await client.post(
        _URL, headers=headers, json={"name": "서비스", "type_key": key}
    )
    assert resp.status_code == 201, resp.text
    return resp.json()["data"]


async def _fields(client: AsyncClient, headers: dict, type_id: str, fields: list):
    return await client.put(
        f"{_URL}/{type_id}/fields", headers=headers, json={"fields": fields}
    )


FIELDS = [
    {"field_key": "role", "label": "직책", "field_type": "TEXT", "is_required": True},
    {
        "field_key": "kind",
        "label": "분류",
        "field_type": "SELECT",
        "options": [{"value": "a", "label": "가"}, {"value": "b", "label": "나"}],
        "default_value": "a",
    },
    {"field_key": "intro", "label": "소개", "field_type": "RICH_TEXT"},
]


class TestDuplicate:
    async def test_copies_fields_not_items(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
    ):
        source = await _type(client, auth_headers)
        resp = await _fields(client, auth_headers, source["id"], FIELDS)
        assert resp.status_code == 200, resp.text
        await _add_item(contents_on["id"], source["id"], {"role": "원장"})

        resp = await client.post(
            f"{_URL}/{source['id']}/duplicate", headers=auth_headers, json={}
        )
        assert resp.status_code == 201, resp.text
        copy = resp.json()["data"]
        assert copy["name"] == "서비스 (복사)"
        assert copy["type_key"] == "svc-copy"
        assert copy["is_active"] is True
        assert copy["item_count"] == 0
        assert [
            (f["field_key"], f["field_type"], f["is_required"]) for f in copy["fields"]
        ] == [
            ("role", "TEXT", True),
            ("kind", "SELECT", False),
            ("intro", "RICH_TEXT", False),
        ]
        kind = copy["fields"][1]
        assert kind["default_value"] == "a"
        assert len(kind["field_options"]["choices"]) == 2
        assert copy["id"] != source["id"]

        # 두 번째 복사는 -copy-2, 이름 · 키를 정해 줄 수도 있다
        second = await client.post(
            f"{_URL}/{source['id']}/duplicate", headers=auth_headers, json={}
        )
        assert second.json()["data"]["type_key"] == "svc-copy-2"
        named = await client.post(
            f"{_URL}/{source['id']}/duplicate",
            headers=auth_headers,
            json={"name": "제품", "type_key": "product"},
        )
        assert (named.json()["data"]["name"], named.json()["data"]["type_key"]) == (
            "제품",
            "product",
        )
        taken = await client.post(
            f"{_URL}/{source['id']}/duplicate",
            headers=auth_headers,
            json={"type_key": "product"},
        )
        assert taken.status_code == 409

        audit = await _sql(
            "SELECT count(*) FROM audit_logs WHERE action = 'CONTENT_TYPE_DUPLICATED'"
            " AND target_id = :id",
            {"id": copy["id"]},
        )
        assert audit[0][0] == 1

    async def test_long_name_and_key_are_cut(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
    ):
        key = "a" * 38
        resp = await client.post(
            _URL, headers=auth_headers, json={"name": "가" * 40, "type_key": key}
        )
        source = resp.json()["data"]
        copy = (
            await client.post(
                f"{_URL}/{source['id']}/duplicate", headers=auth_headers, json={}
            )
        ).json()["data"]
        assert len(copy["name"]) == 40
        assert copy["name"].endswith(" (복사)")
        assert len(copy["type_key"]) <= 40
        assert copy["type_key"].endswith("-copy")

    async def test_limits_and_access(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
        tenant_b_headers: dict,  # noqa: F811
    ):
        source = await _type(client, auth_headers)
        url = f"{_URL}/{source['id']}/duplicate"
        # 다른 사업체 — 기능이 꺼져 있으면 403, 켜져 있어도 RLS 로 404
        other = await client.post(url, headers=tenant_b_headers, json={})
        assert other.status_code in (403, 404)
        missing = f"{_URL}/{uuid.uuid4()}/duplicate"
        assert (
            await client.post(missing, headers=auth_headers, json={})
        ).status_code == 404
        # 요금제 한도 (STANDARD 10개)
        for i in range(9):
            await _type(client, auth_headers, key=f"fill-{i}")
        full = await client.post(url, headers=auth_headers, json={})
        assert full.status_code == 422
        assert full.json()["error"]["code"] == "PLAN_LIMIT_EXCEEDED"
        # 휴지통 유형은 복제하지 않는다
        await client.delete(f"{_URL}/{source['id']}", headers=auth_headers)
        trashed = await client.post(url, headers=auth_headers, json={})
        assert trashed.status_code == 404


class TestActive:
    async def test_inactive_type_blocks_new_items_and_hides_public(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
    ):
        t = await _type(client, auth_headers)
        item = await client.post(
            ITEMS,
            headers=auth_headers,
            json={"type_id": t["id"], "title": "공개", "status": "PUBLISHED"},
        )
        assert item.status_code == 201, item.text
        item_id = item.json()["data"]["id"]
        slug = contents_on["slug"]
        assert (await client.get(_public(slug, t["id"]))).status_code == 200

        off = await client.patch(
            f"{_URL}/{t['id']}", headers=auth_headers, json={"is_active": False}
        )
        assert off.status_code == 200, off.text
        assert off.json()["data"]["is_active"] is False
        listed = (await client.get(_URL, headers=auth_headers)).json()["data"]
        assert (
            next(x for x in listed["types"] if x["id"] == t["id"])["is_active"] is False
        )

        # 공개 화면 — 관리자에게만 안내하는 이유 코드
        hidden = await client.get(_public(slug, t["id"]))
        assert hidden.status_code == 404
        assert hidden.json()["error"]["code"] == "CONTENT_TYPE_INACTIVE"

        # 새 콘텐츠 · 복제는 막고, 있던 콘텐츠는 고칠 수 있다
        new = await client.post(
            ITEMS, headers=auth_headers, json={"type_id": t["id"], "title": "새"}
        )
        assert new.status_code == 409
        assert "꺼 둔 유형" in new.json()["error"]["message"]
        dup = await client.post(f"{ITEMS}/{item_id}/duplicate", headers=auth_headers)
        assert dup.status_code == 409
        edit = await client.patch(
            f"{ITEMS}/{item_id}", headers=auth_headers, json={"title": "고침"}
        )
        assert edit.status_code == 200, edit.text

        on = await client.patch(
            f"{_URL}/{t['id']}", headers=auth_headers, json={"is_active": True}
        )
        assert on.json()["data"]["is_active"] is True
        assert (await client.get(_public(slug, t["id"]))).status_code == 200

    async def test_publish_check_warns_inactive_type(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
    ):
        t = await _type(client, auth_headers)
        sid = await _section(contents_on["id"])
        resp = await _save(client, auth_headers, sid, content_type=t["id"])
        assert resp.status_code == 200, resp.text
        await client.patch(
            f"{_URL}/{t['id']}", headers=auth_headers, json={"is_active": False}
        )
        from tests.test_pages import _enable as enable_pages

        await enable_pages(contents_on["id"])
        pages = (await client.get("/api/v1/pages", headers=auth_headers)).json()[
            "data"
        ]["pages"]
        home = next(p for p in pages if p["page_key"] == "home")
        check = (
            await client.post(
                f"/api/v1/pages/{home['id']}/publish-check", headers=auth_headers
            )
        ).json()["data"]
        codes = [w["code"] for w in check["warnings"] if w["section_id"] == sid]
        assert "REF_INACTIVE" in codes


class TestRichTextField:
    async def test_rich_values_are_cleaned_and_public(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
    ):
        t = await _type(client, auth_headers)
        saved = await _fields(
            client,
            auth_headers,
            t["id"],
            [
                {
                    "field_key": "intro",
                    "label": "소개",
                    "field_type": "RICH_TEXT",
                    # 서식 글은 기본값 · 선택지를 쓰지 않는다
                    "default_value": "무시",
                    "options": [{"value": "x", "label": "x"}],
                }
            ],
        )
        assert saved.status_code == 200, saved.text
        field = saved.json()["data"]["fields"][0]
        assert (field["default_value"], field["field_options"]) == (None, {})

        resp = await client.post(
            ITEMS,
            headers=auth_headers,
            json={
                "type_id": t["id"],
                "title": "서비스",
                "status": "PUBLISHED",
                "data": {"intro": RICH},
            },
        )
        assert resp.status_code == 201, resp.text
        assert resp.json()["data"]["data"]["intro"][0]["type"] == "paragraph"

        items = (await client.get(_public(contents_on["slug"], t["id"]))).json()["data"]
        intro = items[0]["fields"][0]
        assert intro["field_type"] == "RICH_TEXT"
        assert intro["value"][0]["content"][0]["text"] == "굵은 "

    async def test_rich_value_errors_and_empty(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
    ):
        t = await _type(client, auth_headers)
        await _fields(
            client,
            auth_headers,
            t["id"],
            [{"field_key": "intro", "label": "소개", "field_type": "RICH_TEXT"}],
        )

        async def post(value):
            return await client.post(
                ITEMS,
                headers=auth_headers,
                json={"type_id": t["id"], "title": "x", "data": {"intro": value}},
            )

        bad = await post("그냥 글자")
        assert bad.status_code == 400
        assert bad.json()["error"]["field"] == "data.intro"
        unknown = await post([{"type": "script", "content": []}])
        assert unknown.status_code == 400
        text_node = {"type": "text", "text": "가" * 5001}
        long = [{"type": "paragraph", "content": [text_node]}]
        assert (await post(long)).status_code == 400
        # 빈 문단만 있으면 값 없음
        empty = await post([{"type": "paragraph"}])
        assert empty.status_code == 201, empty.text
        assert "intro" not in empty.json()["data"]["data"]

    async def test_type_change_blocked_when_values_exist(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
    ):
        t = await _type(client, auth_headers)
        saved = await _fields(
            client,
            auth_headers,
            t["id"],
            [{"field_key": "intro", "label": "소개", "field_type": "RICH_TEXT"}],
        )
        field_id = saved.json()["data"]["fields"][0]["id"]
        await _add_item(contents_on["id"], t["id"], {"intro": RICH})
        changed = await _fields(
            client,
            auth_headers,
            t["id"],
            [{"id": field_id, "label": "소개", "field_type": "TEXT"}],
        )
        assert changed.status_code == 409
