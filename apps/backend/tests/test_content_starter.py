"""T-367 대표 인사말을 콘텐츠 관리로 — [지금 내용으로 콘텐츠 만들고 연결]."""

# ruff: noqa: F811 (픽스처 인자)

from httpx import AsyncClient

from app.services import content_starter, data_binding
from tests.test_code_data_binding import (
    _apply,
    _block,
    _public,
    _setting,
    no_purge,  # noqa: F401 (픽스처)
    templates,  # noqa: F401 (픽스처)
)
from tests.test_code_layout import _sql
from tests.test_content_types import _switch_off, contents_on  # noqa: F401 (픽스처)
from tests.test_rls import tenant_b, tenant_b_headers  # noqa: F401 (픽스처)

SECTIONS = "/api/v1/sections"


def _url(section_id: str) -> str:
    return f"{SECTIONS}/{section_id}/data-source/from-section"


async def _greeting(client: AsyncClient, headers: dict, tenant_id: str, tpl: str):
    await _apply(client, headers, tpl)
    return await _block(tenant_id, "about-greeting", "CONTENT_BLOCK", "corp-greeting")


async def _settings(section_id: str) -> dict[str, str]:
    rows = await _sql(
        "SELECT field_key, field_value FROM section_settings WHERE section_id = :s",
        {"s": section_id},
    )
    return {r["field_key"]: r["field_value"] or "" for r in rows}


class TestRegistry:
    def test_greeting_and_common_media_are_same_kind(self):
        dyna = data_binding.widget_kind(
            "CONTENT_BLOCK", data_binding.DYNA, "corp-greeting"
        )
        common = data_binding.widget_kind(
            "CONTENT_BLOCK", data_binding.LUMA, "common-media"
        )
        assert dyna == common == data_binding.KIND_GREETING
        widget = data_binding.widget_for(
            "CONTENT_BLOCK", data_binding.DYNA, "corp-greeting"
        )
        assert widget is not None and widget.starter_preset == "greeting"
        assert not widget.repeat

    def test_body_nodes_keep_paragraphs(self):
        nodes = content_starter.body_nodes("첫 문단\n\n둘째 줄\n이어짐\n\n\n")
        assert [n["type"] for n in nodes] == ["paragraph", "paragraph"]
        assert nodes[1]["content"] == [
            {"type": "text", "text": "둘째 줄"},
            {"type": "hardBreak"},
            {"type": "text", "text": "이어짐"},
        ]


class TestCreateFromSection:
    async def test_creates_content_and_links_block(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        tid = contents_on["id"]
        sid = await _greeting(client, auth_headers, tid, templates["hospital"])
        before = await _settings(sid)

        resp = await client.post(_url(sid), headers=auth_headers)
        assert resp.status_code == 201, resp.text
        view = resp.json()["data"]
        assert view["widget"]["starter"] is True
        link = view["data_source"]
        assert link["mode"] == "content"
        assert link["mapping"]["body"] == "body"
        assert link["mapping"]["signer"] == "field:signer"

        # 콘텐츠 관리에 대표 인사말 하나 — 블록 값 그대로
        types = await _sql(
            "SELECT id FROM content_types WHERE tenant_id = :t"
            " AND preset_key = 'greeting' AND deleted_at IS NULL",
            {"t": tid},
        )
        assert len(types) == 1
        items = await _sql(
            "SELECT title, status, data, thumbnail_url FROM content_items"
            " WHERE type_id = :y",
            {"y": types[0]["id"]},
        )
        assert len(items) == 1
        item = items[0]
        assert item["status"] == "PUBLISHED"
        assert item["data"]["signer"] == before["signer"]
        assert item["thumbnail_url"] == before["image_url"]

        # 홈페이지 블록은 연결 결과로 — 문단 · 서명이 전과 같다
        public = (await _public(tid))[sid]
        paras = [p.strip() for p in before["body"].split("\n\n") if p.strip()]
        assert _setting(public, "body") == "\n\n".join(paras)
        assert _setting(public, "signer") == before["signer"]
        assert _setting(public, "image_url") == before["image_url"]

        # 다시 누르면 409 — 이미 연결됨
        again = await client.post(_url(sid), headers=auth_headers)
        assert again.status_code == 409

    async def test_reuses_existing_greeting_type(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        tid = contents_on["id"]
        resp = await client.post(
            "/api/v1/contents/types",
            headers=auth_headers,
            json={"preset_key": "greeting"},
        )
        assert resp.status_code == 201, resp.text
        sid = await _greeting(client, auth_headers, tid, templates["hospital"])
        assert (await client.post(_url(sid), headers=auth_headers)).status_code == 201
        rows = await _sql(
            "SELECT count(*) AS n FROM content_types WHERE tenant_id = :t"
            " AND preset_key = 'greeting' AND deleted_at IS NULL",
            {"t": tid},
        )
        assert rows[0]["n"] == 1

    async def test_list_block_is_400(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["hospital"])
        sid = await _block(contents_on["id"], "faq", "CONTENT_BLOCK", "corp-faq")
        resp = await client.post(_url(sid), headers=auth_headers)
        assert resp.status_code == 400

    async def test_switch_off_is_403(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        tid = contents_on["id"]
        sid = await _greeting(client, auth_headers, tid, templates["hospital"])
        await _switch_off(tid)
        assert (await client.post(_url(sid), headers=auth_headers)).status_code == 403

    async def test_other_tenant_is_404(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,
        templates,
        tenant_b_headers: dict,
    ):
        sid = await _greeting(
            client, auth_headers, contents_on["id"], templates["hospital"]
        )
        resp = await client.post(_url(sid), headers=tenant_b_headers)
        assert resp.status_code in (403, 404)

    async def test_requires_auth(self, client: AsyncClient):
        resp = await client.post(_url("00000000-0000-0000-0000-000000000000"))
        assert resp.status_code == 401
