# ruff: noqa: F811 — 픽스처를 다른 테스트 파일에서 가져와 쓴다
"""T-389 내 디자인 저장 · 다시 넣기 (스튜디오 기획 13장).

- 고른 블록의 글 · 사진 · 디자인을 그대로 저장, 얹은 요소 자리(place)는 빼고
- 지금 템플릿에서 저장한 것만 보이고 넣을 수 있다
- 넣으면 따로 고치는 새 블록 (공통 블록처럼 이어지지 않는다)
- 30개까지, 이름 1~40자, 보기 전용 · 다른 사업체는 못 쓴다
"""

import json

import pytest
from httpx import AsyncClient

from app.services import saved_design, section_manage
from tests.test_code_layout import _sql
from tests.test_rls import tenant_b, tenant_b_headers  # noqa: F401 (픽스처)
from tests.test_template_carry import (
    A_SAMPLE,
    _apply,
    _edit,
    _home,
    two_code_templates,  # noqa: F401 (픽스처)
)
from tests.test_templates_code import _sections
from tests.test_tenant_viewer import viewer_headers  # noqa: F401 (픽스처)

URL = "/api/v1/saved-designs"
STYLE = {
    "pc": {"columns": 2, "paddingTop": 40},
    "look": "split",
    "move": {"title": {"pc": {"x": 12, "y": -4}}},
    "place": {"pc": {"x": 1, "y": 2}},
}


async def _intro(client: AsyncClient, headers: dict, templates: dict) -> dict:
    await _apply(client, headers, templates["a"], "replace_with_sample")
    intro = _home(await _sections(client, headers), "INTRO")
    await _edit(client, headers, intro, title="우리 이야기")
    await _sql(
        "UPDATE sections SET style = CAST(:s AS jsonb) WHERE id = :i",
        {"s": json.dumps(STYLE), "i": intro["id"]},
    )
    return intro


async def _save(client: AsyncClient, headers: dict, section_id: str, name="소개 꾸밈"):
    return await client.post(
        URL, json={"section_id": section_id, "name": name}, headers=headers
    )


async def _cleanup(tenant_id: str) -> None:
    await _sql("DELETE FROM saved_designs WHERE tenant_id = :t", {"t": tenant_id})


@pytest.fixture(autouse=True)
async def _clean(test_tenant: dict, monkeypatch):
    # 시험 템플릿 코드는 매번 달라 파일 대신 그 샘플로 넣을 블록 종류를 정한다
    monkeypatch.setattr(section_manage, "load_sample", lambda code: A_SAMPLE)
    # 블록 추가는 STANDARD 이상 (섹션 추가와 같은 규칙)
    await _sql(
        "UPDATE tenants SET plan_type = 'STANDARD' WHERE id = :t",
        {"t": test_tenant["id"]},
    )
    yield
    await _cleanup(test_tenant["id"])


class TestSave:
    async def test_save_list_rename_delete(
        self, client, auth_headers, two_code_templates
    ):
        intro = await _intro(client, auth_headers, two_code_templates)
        resp = await _save(client, auth_headers, intro["id"], name="  소개 꾸밈  ")
        assert resp.status_code == 201, resp.text
        saved = resp.json()["data"]
        assert saved["name"] == "소개 꾸밈"
        assert saved["section_type"] == "INTRO"
        rows = await _sql(
            "SELECT settings, style FROM saved_designs WHERE id = :i",
            {"i": saved["id"]},
        )
        # 얹은 요소 자리는 빼고, 모양 · 옮긴 거리 · 기기별 값은 그대로
        assert rows[0]["style"] == {k: v for k, v in STYLE.items() if k != "place"}
        values = {s["field_key"]: s["field_value"] for s in rows[0]["settings"]}
        assert values["title"] == "우리 이야기"

        listed = (await client.get(URL, headers=auth_headers)).json()["data"]
        assert [d["id"] for d in listed["designs"]] == [saved["id"]]
        assert listed["limit"] == saved_design.SAVED_DESIGN_LIMIT

        renamed = await client.patch(
            f"{URL}/{saved['id']}", json={"name": "새 이름"}, headers=auth_headers
        )
        assert renamed.json()["data"]["name"] == "새 이름"
        assert (
            await client.delete(f"{URL}/{saved['id']}", headers=auth_headers)
        ).status_code == 200
        listed = (await client.get(URL, headers=auth_headers)).json()["data"]
        assert listed["designs"] == []

    async def test_name_and_missing(self, client, auth_headers, two_code_templates):
        intro = await _intro(client, auth_headers, two_code_templates)
        assert (await _save(client, auth_headers, intro["id"], "")).status_code in (
            400,
            422,
        )
        assert (
            await _save(client, auth_headers, intro["id"], " " * 3)
        ).status_code == 400
        missing = "00000000-0000-0000-0000-000000000000"
        assert (await _save(client, auth_headers, missing)).status_code == 404
        assert (
            await client.patch(
                f"{URL}/{missing}", json={"name": "a"}, headers=auth_headers
            )
        ).status_code == 404

    async def test_limit(self, client, auth_headers, two_code_templates, monkeypatch):
        monkeypatch.setattr(saved_design, "SAVED_DESIGN_LIMIT", 1)
        intro = await _intro(client, auth_headers, two_code_templates)
        assert (await _save(client, auth_headers, intro["id"])).status_code == 201
        resp = await _save(client, auth_headers, intro["id"])
        assert resp.status_code == 422
        assert resp.json()["error"]["code"] == "PLAN_LIMIT_EXCEEDED"

    async def test_placed_element_cannot_be_saved(
        self, client, auth_headers, two_code_templates
    ):
        intro = await _intro(client, auth_headers, two_code_templates)
        hero = _home(await _sections(client, auth_headers), "HERO_SLIDER")
        await _sql(
            "UPDATE sections SET parent_section_id = :p WHERE id = :i",
            {"p": hero["id"], "i": intro["id"]},
        )
        assert (await _save(client, auth_headers, intro["id"])).status_code == 400


class TestInsert:
    async def test_insert_is_separate_copy(
        self, client, auth_headers, two_code_templates
    ):
        intro = await _intro(client, auth_headers, two_code_templates)
        saved = (await _save(client, auth_headers, intro["id"])).json()["data"]
        resp = await client.post(
            f"{URL}/{saved['id']}/insert",
            json={"page_key": "home"},
            headers=auth_headers,
        )
        assert resp.status_code == 201, resp.text
        new_id = resp.json()["data"]["section_id"]
        assert new_id != intro["id"]
        fresh = next(
            s for s in await _sections(client, auth_headers) if s["id"] == new_id
        )
        values = {s["field_key"]: s["field_value"] for s in fresh["settings"]}
        assert values["title"] == "우리 이야기"
        assert fresh["label"] == "소개 꾸밈"
        rows = await _sql(
            "SELECT style, block_id FROM sections WHERE id = :i", {"i": new_id}
        )
        assert rows[0]["style"]["look"] == "split"
        assert rows[0]["style"]["pc"] == {"columns": 2, "paddingTop": 40}
        assert rows[0]["block_id"] is None
        # 원래 블록을 고쳐도 넣은 블록은 그대로
        await _edit(client, auth_headers, intro, title="원래만 바뀜")
        fresh = next(
            s for s in await _sections(client, auth_headers) if s["id"] == new_id
        )
        assert {s["field_key"]: s["field_value"] for s in fresh["settings"]}[
            "title"
        ] == "우리 이야기"

    async def test_other_template_hidden_and_blocked(
        self, client, auth_headers, two_code_templates
    ):
        intro = await _intro(client, auth_headers, two_code_templates)
        saved = (await _save(client, auth_headers, intro["id"])).json()["data"]
        await _apply(
            client, auth_headers, two_code_templates["b"], "replace_with_sample"
        )
        listed = (await client.get(URL, headers=auth_headers)).json()["data"]
        assert listed["designs"] == []
        resp = await client.post(
            f"{URL}/{saved['id']}/insert",
            json={"page_key": "home"},
            headers=auth_headers,
        )
        assert resp.status_code == 400
        # 돌아가면 다시 보인다
        await _apply(client, auth_headers, two_code_templates["a"], "keep")
        listed = (await client.get(URL, headers=auth_headers)).json()["data"]
        assert [d["id"] for d in listed["designs"]] == [saved["id"]]

    async def test_insert_missing_page(self, client, auth_headers, two_code_templates):
        intro = await _intro(client, auth_headers, two_code_templates)
        saved = (await _save(client, auth_headers, intro["id"])).json()["data"]
        resp = await client.post(
            f"{URL}/{saved['id']}/insert",
            json={"page_key": "no-such-page"},
            headers=auth_headers,
        )
        # 섹션 추가와 같은 응답
        plain = await client.post(
            "/api/v1/sections",
            json={"section_type": "INTRO", "page_key": "no-such-page"},
            headers=auth_headers,
        )
        assert resp.status_code == plain.status_code
        assert resp.status_code in (400, 404)


class TestAccess:
    async def test_unauthorized(self, client):
        assert (await client.get(URL)).status_code == 401

    async def test_viewer_can_list_only(
        self, client, auth_headers, viewer_headers, two_code_templates
    ):
        intro = await _intro(client, auth_headers, two_code_templates)
        assert (await client.get(URL, headers=viewer_headers)).status_code == 200
        assert (await _save(client, viewer_headers, intro["id"])).status_code == 403

    async def test_other_tenant(
        self, client, auth_headers, tenant_b_headers, two_code_templates
    ):
        intro = await _intro(client, auth_headers, two_code_templates)
        saved = (await _save(client, auth_headers, intro["id"])).json()["data"]
        # 다른 사업체는 남의 블록 · 내 디자인을 못 본다
        assert (await _save(client, tenant_b_headers, intro["id"])).status_code in (
            400,
            404,
        )
        assert (
            await client.delete(f"{URL}/{saved['id']}", headers=tenant_b_headers)
        ).status_code == 404
        assert (await client.get(URL, headers=tenant_b_headers)).json()["data"][
            "designs"
        ] == []
