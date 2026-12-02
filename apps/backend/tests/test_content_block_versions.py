"""공통 블록 직접 등록 · 고치기 · 복제 · 미리보기 · 버전 (T-280, V3-16 · 원본 CM-04)."""

# ruff: noqa: F811 (픽스처 인자)

from httpx import AsyncClient

from tests.test_content_blocks import (
    BLOCKS,
    SECTIONS,
    _create,
    _section,
    _values,
    contents_on,  # noqa: F401 (픽스처)
    purged,  # noqa: F401 (픽스처)
)
from tests.test_content_types import _disable, _enable
from tests.test_rls import tenant_b, tenant_b_headers  # noqa: F401 (픽스처)


def _setting(key: str, value: str) -> dict:
    return {"field_key": key, "field_value": value, "value_type": "STRING"}


async def _versions(client: AsyncClient, headers: dict, block_id: str) -> list:
    resp = await client.get(f"{BLOCKS}/{block_id}/versions", headers=headers)
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]


async def _linked(client: AsyncClient, headers: dict, tenant_id: str) -> tuple:
    source = await _section(tenant_id)
    block = (await _create(client, headers, source)).json()["data"]
    return source, block


class TestDirectCreate:
    async def test_kinds_and_create_with_starter_values(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        kinds = (await client.get(f"{BLOCKS}/kinds", headers=auth_headers)).json()[
            "data"
        ]
        types = {k["section_type"] for k in kinds}
        assert {"HERO_BANNER", "CTA", "FAQ", "CARD_GRID", "CONTENT_LIST"} <= types

        resp = await client.post(
            BLOCKS, headers=auth_headers, json={"section_type": "FAQ", "name": "FAQ"}
        )
        assert resp.status_code == 201, resp.text
        block = resp.json()["data"]
        assert block["type_label"] == "자주 묻는 질문"
        assert block["usage"] == []
        assert block["version"] == 1
        assert "faq_items" in {s["field_key"] for s in block["settings"]}
        versions = await _versions(client, auth_headers, block["id"])
        assert [(v["version"], v["source"]) for v in versions] == [(1, "create")]

        # 그릴 수 없는 종류 · 섹션과 종류 둘 다 · 둘 다 없음
        for body in (
            {"section_type": "NOPE", "name": "x"},
            {"section_type": "CTA", "section_id": block["id"], "name": "x"},
            {"name": "x"},
        ):
            resp = await client.post(BLOCKS, headers=auth_headers, json=body)
            assert resp.status_code == 400, body


class TestEdit:
    async def test_edit_updates_linked_sections_and_versions(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        source, block = await _linked(client, auth_headers, contents_on["id"])
        resp = await client.put(
            f"{BLOCKS}/{block['id']}/settings",
            headers=auth_headers,
            json={"settings": [_setting("intro_text", "새 인사말")]},
        )
        assert resp.status_code == 200, resp.text
        assert resp.json()["data"]["version"] == 2
        assert (await _values(source))["intro_text"] == "새 인사말"

        # 같은 값은 버전을 늘리지 않는다
        await client.put(
            f"{BLOCKS}/{block['id']}/settings",
            headers=auth_headers,
            json={"settings": [_setting("intro_text", "새 인사말")]},
        )
        versions = await _versions(client, auth_headers, block["id"])
        assert [(v["version"], v["source"], v["changed"]) for v in versions] == [
            (2, "edit", ["intro_text"]),
            (1, "create", []),
        ]
        assert versions[0]["author_email"]

        # 섹션 저장과 같은 검사
        bad = await client.put(
            f"{BLOCKS}/{block['id']}/settings",
            headers=auth_headers,
            json={"settings": [_setting("mobile_hidden", "모름")]},
        )
        assert bad.status_code == 400

    async def test_section_edit_and_rename_are_versions(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        source, block = await _linked(client, auth_headers, contents_on["id"])
        resp = await client.patch(
            f"{SECTIONS}/{source}",
            headers=auth_headers,
            json={"settings": [_setting("intro_text", "섹션에서 고침")]},
        )
        assert resp.status_code == 200, resp.text
        await client.patch(
            f"{BLOCKS}/{block['id']}", headers=auth_headers, json={"name": "새 이름"}
        )
        versions = await _versions(client, auth_headers, block["id"])
        assert [(v["source"], v["changed"]) for v in versions] == [
            ("rename", ["name"]),
            ("section", ["intro_text"]),
            ("create", []),
        ]

    async def test_rollback(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        source, block = await _linked(client, auth_headers, contents_on["id"])
        await client.put(
            f"{BLOCKS}/{block['id']}/settings",
            headers=auth_headers,
            json={"settings": [_setting("intro_text", "둘째")]},
        )
        resp = await client.post(
            f"{BLOCKS}/{block['id']}/versions/1/rollback", headers=auth_headers
        )
        assert resp.status_code == 200, resp.text
        assert resp.json()["data"]["version"] == 3
        assert (await _values(source))["intro_text"] == "안녕하세요"
        top = (await _versions(client, auth_headers, block["id"]))[0]
        assert (top["source"], top["memo"]) == ("rollback", "버전 1에서 되돌림")
        # 지금과 같은 버전 · 없는 버전
        same = await client.post(
            f"{BLOCKS}/{block['id']}/versions/3/rollback", headers=auth_headers
        )
        assert same.status_code == 409
        missing = await client.post(
            f"{BLOCKS}/{block['id']}/versions/9/rollback", headers=auth_headers
        )
        assert missing.status_code == 404


class TestDuplicateAndPreview:
    async def test_duplicate_has_no_linked_sections(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        _, block = await _linked(client, auth_headers, contents_on["id"])
        resp = await client.post(
            f"{BLOCKS}/{block['id']}/duplicate", headers=auth_headers
        )
        assert resp.status_code == 201, resp.text
        copy = resp.json()["data"]
        assert copy["name"] == "인사말 (복사본)"
        assert copy["usage"] == []
        assert copy["settings"] == block["settings"]
        versions = await _versions(client, auth_headers, copy["id"])
        assert versions[0]["memo"] == "'인사말' 복제"

    async def test_preview_draws_only_the_block_with_unsaved_values(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        source, block = await _linked(client, auth_headers, contents_on["id"])
        resp = await client.post(
            f"{BLOCKS}/{block['id']}/preview",
            headers=auth_headers,
            json={"settings": [_setting("intro_text", "저장 안 한 값")]},
        )
        assert resp.status_code == 200, resp.text
        token = resp.json()["data"]["token"]
        site = (
            await client.get(f"/api/public/site/{contents_on['slug']}/draft/{token}")
        ).json()["data"]
        home = [s for s in site["sections"] if s["page_key"] == "home"]
        assert [s["id"] for s in home] == [block["id"]]
        values = {s["field_key"]: s["field_value"] for s in home[0]["settings"]}
        assert values["intro_text"] == "저장 안 한 값"
        # 미리보기는 저장하지 않는다
        assert (await _values(source))["intro_text"] == "안녕하세요"
        bad = await client.post(
            f"{BLOCKS}/{block['id']}/preview",
            headers=auth_headers,
            json={"settings": [_setting("mobile_hidden", "모름")]},
        )
        assert bad.status_code == 400

    async def test_other_tenant_cannot_touch(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,
        tenant_b: dict,
        tenant_b_headers: dict,
    ):
        _, block = await _linked(client, auth_headers, contents_on["id"])
        await _enable(tenant_b["tenant_id"])
        try:
            h = tenant_b_headers
            base = f"{BLOCKS}/{block['id']}"
            assert (await client.get(base, headers=h)).status_code == 404
            assert (await client.get(f"{base}/versions", headers=h)).status_code == 404
            for path, body in (
                (f"{base}/duplicate", None),
                (f"{base}/preview", {}),
                (f"{base}/versions/1/rollback", None),
            ):
                resp = await client.post(path, headers=h, json=body)
                assert resp.status_code == 404, path
            resp = await client.put(
                f"{base}/settings",
                headers=h,
                json={"settings": [_setting("intro_text", "x")]},
            )
            assert resp.status_code == 404
        finally:
            await _disable(tenant_b["tenant_id"])
