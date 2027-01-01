# ruff: noqa: F811 — 픽스처를 다른 테스트 파일에서 가져와 쓴다
"""T-391 스튜디오 명령 검사 (스튜디오 기획 14.2).

- 저장하지 않고 명령마다 통과 · 거절만 — 사람이 누를 때와 같은 규칙
- 블록은 별명으로만, 이 페이지 블록이 아니면 거절 · 늦게 온 답은 거절
- AI 가 하지 않는 일은 이유와 함께 거절
"""

from datetime import UTC, datetime, timedelta

import pytest
from httpx import AsyncClient

from app.services import section_look, section_manage, site_cache, studio_command
from tests.test_board_latest import _board
from tests.test_code_layout import _sql
from tests.test_rls import tenant_b, tenant_b_headers  # noqa: F401 (픽스처)
from tests.test_template_carry import (
    A_SAMPLE,
    _apply,
    two_code_templates,  # noqa: F401 (픽스처)
)
from tests.test_templates_code import _sections
from tests.test_tenant_viewer import viewer_headers  # noqa: F401 (픽스처)

URL = "/api/v1/studio-commands/check"


@pytest.fixture(autouse=True)
async def _setup(test_tenant: dict, monkeypatch):
    monkeypatch.setattr(section_manage, "load_sample", lambda code: A_SAMPLE)

    async def fake_purge(_db, _tenant_id):
        return True

    monkeypatch.setattr(site_cache, "purge_site", fake_purge)
    await _sql(
        "UPDATE tenants SET plan_type = 'STANDARD' WHERE id = :t",
        {"t": test_tenant["id"]},
    )


async def _home(client: AsyncClient, headers: dict, templates: dict):
    """올리바 같은 시험 템플릿 A 를 예시 글로 — 홈 페이지 id 와 블록 별명"""
    await _apply(client, headers, templates["a"], "replace_with_sample")
    pages = (await client.get("/api/v1/pages", headers=headers)).json()["data"]
    items = pages["pages"] if isinstance(pages, dict) else pages
    page = next(p for p in items if p["page_key"] == "home")
    home = [s for s in await _sections(client, headers) if s["page_key"] == "home"]
    home.sort(key=lambda s: s["display_order"])
    aliases = {f"b{i}": {"id": s["id"]} for i, s in enumerate(home, start=1)}
    by_type = {s["section_type"]: f"b{i}" for i, s in enumerate(home, start=1)}
    return page["id"], aliases, by_type, home


async def _check(client, headers, page_id, aliases, *commands):
    return await client.post(
        URL,
        json={"page_id": page_id, "aliases": aliases, "commands": list(commands)},
        headers=headers,
    )


def _results(resp) -> list[dict]:
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]["results"]


class TestBlockCommands:
    async def test_fields_style_visible_pass_without_saving(
        self, client, auth_headers, two_code_templates
    ):
        page_id, aliases, by_type, home = await _home(
            client, auth_headers, two_code_templates
        )
        intro = by_type["INTRO"]
        resp = await _check(
            client,
            auth_headers,
            page_id,
            aliases,
            {
                "op": "set_fields",
                "block": intro,
                "values": {"title": {"value": "새 제목"}},
            },
            {"op": "set_style", "block": intro, "style": {"mobile": {"columns": 1}}},
            {"op": "set_style", "block": intro, "style": {"mobile": {"gap": 16}}},
            {"op": "set_visible", "block": intro, "visible": False},
        )
        results = _results(resp)
        assert [r["ok"] for r in results] == [True, True, True, True], results
        assert results[0]["after"] == {"title": {"value": "새 제목", "format": "plain"}}
        # 같은 블록의 다음 디자인은 앞 명령 위에 합친다
        assert results[2]["after"]["mobile"] == {"columns": 1, "gap": 16}
        assert results[3]["after"] == {"visible": False}
        assert resp.json()["data"]["ok_count"] == 4
        # 저장하지 않는다
        rows = await _sql(
            "SELECT s.style, s.is_active, st.field_value FROM sections s"
            " JOIN section_settings st ON st.section_id = s.id"
            " WHERE s.id = :i AND st.field_key = 'title'",
            {"i": aliases[intro]["id"]},
        )
        assert rows[0]["field_value"] == "A 소개 제목"
        assert rows[0]["is_active"] is True
        assert not (rows[0]["style"] or {}).get("mobile")

    async def test_field_and_style_rejections(
        self, client, auth_headers, two_code_templates
    ):
        page_id, aliases, by_type, _ = await _home(
            client, auth_headers, two_code_templates
        )
        intro = by_type["INTRO"]
        results = _results(
            await _check(
                client,
                auth_headers,
                page_id,
                aliases,
                {
                    "op": "set_fields",
                    "block": intro,
                    "values": {"nope": {"value": "x"}},
                },
                {
                    "op": "set_fields",
                    "block": intro,
                    "values": {"title": {"value": "가" * 5000}},
                },
                {
                    "op": "set_fields",
                    "block": intro,
                    "values": {"button_url": {"value": "javascript:alert(1)"}},
                },
                {
                    "op": "set_style",
                    "block": intro,
                    "style": {"mobile": {"columns": 9}},
                },
                {"op": "set_style", "block": intro, "style": {"place": {"pc": {}}}},
                {"op": "set_style", "block": intro, "style": {"look": "split"}},
                {
                    "op": "set_style",
                    "block": intro,
                    "style": {"link": {"title": {"kind": "consult"}}},
                },
                {
                    "op": "set_style",
                    "block": intro,
                    "style": {"anim": {"title": {"kind": "enter", "fx": "up"}}},
                },
                {
                    "op": "set_style",
                    "block": intro,
                    "style": {"hover": {"title": {"lift": 6}}},
                },
                {
                    "op": "set_style",
                    "block": intro,
                    "style": {"card": {"0": {"hidden": True}}},
                },
                # 슬라이드 설정 · 높이도 사람이 고른다 (T-412)
                {
                    "op": "set_style",
                    "block": intro,
                    "style": {"slideshow": {"fx": "fade"}},
                },
                {
                    "op": "set_style",
                    "block": intro,
                    "style": {"pc": {"slideHeight": 600}},
                },
            )
        )
        assert [r["ok"] for r in results] == [False] * 12
        assert results[10]["reason"] == studio_command.MSG_STYLE_LOCKED
        assert results[11]["reason"] == studio_command.MSG_STYLE_LOCKED
        assert "없는 칸" in results[0]["reason"]
        assert "이하" in results[1]["reason"]
        assert results[3]["reason"] == studio_command.MSG_STYLE
        assert results[4]["reason"] == studio_command.MSG_STYLE_LOCKED
        assert results[5]["reason"] == studio_command.MSG_STYLE_LOCKED
        # 링크는 사람이 고른다 (T-417)
        assert results[6]["reason"] == studio_command.MSG_STYLE_LOCKED
        # 애니메이션도 사람이 고른다 (T-409, 2026-12-31 사용자 결정)
        assert results[7]["reason"] == studio_command.MSG_STYLE_LOCKED
        # 마우스 올렸을 때 모양도 (T-410)
        assert results[8]["reason"] == studio_command.MSG_STYLE_LOCKED
        # 카드 하나 디자인도 (T-411)
        assert results[9]["reason"] == studio_command.MSG_STYLE_LOCKED

    async def test_look_uses_template_looks(
        self, client, auth_headers, two_code_templates, monkeypatch
    ):
        page_id, aliases, by_type, _ = await _home(
            client, auth_headers, two_code_templates
        )
        looks = {
            "blocks": {
                "INTRO": {
                    "default": "basic",
                    "looks": [{"key": "basic"}, {"key": "split"}],
                }
            },
            "header": {"default": "bar", "looks": [{"key": "bar"}, {"key": "center"}]},
        }
        monkeypatch.setattr(section_look, "load_looks", lambda code: looks)
        intro, hero = by_type["INTRO"], by_type["HERO_SLIDER"]
        results = _results(
            await _check(
                client,
                auth_headers,
                page_id,
                aliases,
                {"op": "set_look", "block": intro, "look": "split"},
                {"op": "set_look", "block": intro, "look": "basic"},
                {"op": "set_look", "block": intro, "look": "nope"},
                {"op": "set_look", "block": hero, "look": "split"},
                {"op": "set_chrome_look", "part": "header", "look": "center"},
                {"op": "set_chrome_look", "part": "footer", "look": "x"},
            )
        )
        assert [r["ok"] for r in results] == [True, True, False, False, True, False]
        assert results[0]["after"] == {"look": "split"}
        assert results[1]["after"] == {"look": None}  # 기본 모양
        assert results[2]["reason"] == section_look.MSG_UNKNOWN_LOOK
        assert results[3]["reason"] == section_look.MSG_NO_LOOKS


class TestPageCommands:
    async def test_move_and_nested(self, client, auth_headers, two_code_templates):
        page_id, aliases, by_type, _ = await _home(
            client, auth_headers, two_code_templates
        )
        intro, hero = by_type["INTRO"], by_type["HERO_SLIDER"]
        ok = _results(
            await _check(
                client,
                auth_headers,
                page_id,
                aliases,
                {"op": "move_block", "block": hero, "after": intro},
                {"op": "move_block", "block": intro},
                {"op": "move_block", "block": intro, "after": intro},
            )
        )
        assert [r["ok"] for r in ok] == [True, True, False]
        assert ok[0]["after"] == {"after_section_id": aliases[intro]["id"]}
        assert ok[1]["after"] == {"after_section_id": None}
        await _sql(
            "UPDATE sections SET parent_section_id = :p WHERE id = :i",
            {"p": aliases[hero]["id"], "i": aliases[intro]["id"]},
        )
        nested = _results(
            await _check(
                client,
                auth_headers,
                page_id,
                aliases,
                {"op": "move_block", "block": intro},
            )
        )
        assert nested[0]["reason"] == studio_command.MSG_NESTED

    async def test_insert_kinds_and_limit(
        self, client, auth_headers, two_code_templates, monkeypatch
    ):
        page_id, aliases, by_type, home = await _home(
            client, auth_headers, two_code_templates
        )
        results = _results(
            await _check(
                client,
                auth_headers,
                page_id,
                aliases,
                {
                    "op": "insert_block",
                    "section_type": "INTRO",
                    "after": by_type["INTRO"],
                },
                {"op": "insert_block", "section_type": "NO_SUCH_KIND"},
                {"op": "insert_block"},
            )
        )
        assert [r["ok"] for r in results] == [True, False, False]
        assert (
            results[0]["after"]["after_section_id"] == aliases[by_type["INTRO"]]["id"]
        )
        assert results[1]["reason"] == studio_command.MSG_KIND
        assert results[2]["reason"] == studio_command.MSG_INSERT_ONE

        # 한도 — 앞 명령으로 넣을 블록까지 센다
        monkeypatch.setitem(section_manage.SECTION_LIMITS, "STANDARD", len(home) + 1)
        limited = _results(
            await _check(
                client,
                auth_headers,
                page_id,
                aliases,
                {"op": "insert_block", "section_type": "INTRO"},
                {"op": "insert_block", "section_type": "INTRO"},
            )
        )
        assert [r["ok"] for r in limited] == [True, False]
        assert "까지" in limited[1]["reason"]

    async def test_board_link(self, client, auth_headers, two_code_templates):
        page_id, aliases, by_type, _ = await _home(
            client, auth_headers, two_code_templates
        )
        board = await _board(client, auth_headers, "studio-notice")
        results = _results(
            await _check(
                client,
                auth_headers,
                page_id,
                aliases,
                {
                    "op": "insert_block",
                    "section_type": "BOARD_LATEST",
                    "board": board["id"],
                    "count": 3,
                },
                {
                    "op": "insert_block",
                    "section_type": "BOARD_LATEST",
                    "board": "00000000-0000-0000-0000-000000000000",
                },
                {"op": "insert_block", "section_type": "INTRO", "board": board["id"]},
                {"op": "link_board", "block": by_type["INTRO"], "board": board["id"]},
            )
        )
        assert [r["ok"] for r in results] == [True, False, False, False], results
        assert results[0]["after"]["settings"]["latest_board"] == board["id"]
        assert results[0]["after"]["settings"]["post_count"] == "3"
        assert "게시판" in results[1]["reason"]
        assert results[2]["reason"] == studio_command.MSG_NOT_LATEST
        assert results[3]["reason"] == studio_command.MSG_NOT_LATEST


class TestGuards:
    async def test_forbidden_unknown_and_bad_format(
        self, client, auth_headers, two_code_templates
    ):
        page_id, aliases, by_type, _ = await _home(
            client, auth_headers, two_code_templates
        )
        results = _results(
            await _check(
                client,
                auth_headers,
                page_id,
                aliases,
                {"op": "publish"},
                {"op": "change_template", "template": "x"},
                {"op": "delete_page"},
                {"op": "insert_code", "html": "<script>"},
                {"op": "fly_away"},
                {"op": "set_visible", "block": by_type["INTRO"]},
                {"op": "set_visible", "block": "b99", "visible": False},
            )
        )
        assert all(not r["ok"] for r in results)
        assert results[0]["reason"] == "공개은(는) AI 가 하지 않아요. 직접 해 주세요."
        assert "템플릿 바꾸기" in results[1]["reason"]
        assert "페이지 지우기" in results[2]["reason"]
        assert "코드 넣기" in results[3]["reason"]
        assert results[4]["reason"] == studio_command.MSG_UNKNOWN_OP
        assert results[5]["reason"] == studio_command.MSG_BAD_FORMAT
        assert results[6]["reason"] == studio_command.MSG_NO_BLOCK

    async def test_stale_block_rejected(self, client, auth_headers, two_code_templates):
        page_id, aliases, by_type, _ = await _home(
            client, auth_headers, two_code_templates
        )
        intro = by_type["INTRO"]
        seen = datetime.now(UTC) - timedelta(minutes=5)
        aliases[intro]["updated_at"] = seen.isoformat()
        results = _results(
            await _check(
                client,
                auth_headers,
                page_id,
                aliases,
                {"op": "set_visible", "block": intro, "visible": False},
            )
        )
        assert results[0]["reason"] == studio_command.MSG_STALE
        aliases[intro]["updated_at"] = (
            datetime.now(UTC) + timedelta(minutes=5)
        ).isoformat()
        fresh = _results(
            await _check(
                client,
                auth_headers,
                page_id,
                aliases,
                {"op": "set_visible", "block": intro, "visible": False},
            )
        )
        assert fresh[0]["ok"] is True

    async def test_access(
        self,
        client,
        auth_headers,
        viewer_headers,
        tenant_b_headers,
        two_code_templates,
    ):
        page_id, aliases, by_type, _ = await _home(
            client, auth_headers, two_code_templates
        )
        cmd = {"op": "set_visible", "block": by_type["INTRO"], "visible": False}
        assert (await client.post(URL, json={})).status_code == 401
        viewer = await _check(client, viewer_headers, page_id, aliases, cmd)
        assert viewer.status_code == 403
        # 다른 사업체 — 페이지부터 보이지 않는다
        other = await _check(client, tenant_b_headers, page_id, aliases, cmd)
        assert other.status_code == 404
        missing = await _check(
            client,
            auth_headers,
            "00000000-0000-0000-0000-000000000000",
            aliases,
            cmd,
        )
        assert missing.status_code == 404
        too_many = await client.post(
            URL,
            json={"page_id": page_id, "aliases": aliases, "commands": [cmd] * 31},
            headers=auth_headers,
        )
        assert too_many.status_code in (400, 422)

    async def test_make_aliases(self, client, auth_headers, two_code_templates):
        _, _, _, home = await _home(client, auth_headers, two_code_templates)

        class Row:
            def __init__(self, s: dict) -> None:
                self.id = s["id"]
                self.updated_at = None

        aliases = studio_command.make_aliases([Row(s) for s in home])
        assert list(aliases) == [f"b{i}" for i in range(1, len(home) + 1)]
        assert str(aliases["b1"].id) == home[0]["id"]
