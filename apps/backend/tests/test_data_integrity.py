"""참조 무결성 · 순환 방지 · 원본 변경 경고 · 영향 · 연결 해제 (T-283, V3-19)."""

# ruff: noqa: F811 (픽스처 인자)

import json
import uuid

from httpx import AsyncClient
from sqlalchemy import select, text

from app.models.content import ContentReference
from app.services import content_reference, page_check
from app.services.content_reference import closes_loop
from tests.conftest import _TestSession  # type: ignore
from tests.test_content_history import _item
from tests.test_content_types import _URL, _sql, contents_on  # noqa: F401 (픽스처)
from tests.test_data_binding import (
    BOARDS,
    SECTIONS,
    _public_sections,
    _put,
    _service_type,
    _setting,
    _view,
    _widget,
    no_purge,  # noqa: F401 (픽스처)
)

CARDS = {
    "title": "title",
    "description": "field:card_title",
    "link_url": "field:detail",
}


async def _connect(client, headers, section_id: str, type_id: str, **extra):
    resp = await _put(
        client,
        headers,
        section_id,
        {
            "mode": "content",
            "source": {"kind": "content_type", "id": type_id},
            "mapping": dict(CARDS),
            **extra,
        },
    )
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]


async def _session():
    session = _TestSession()
    await session.execute(text("SELECT set_config('app.is_super_admin', 'true', true)"))
    return session


def _input(field: dict) -> dict:
    """칸 응답 → 칸 저장 입력 모양."""
    data = {k: field[k] for k in ("id", "field_key", "label", "field_type")}
    options = field.get("options") or (field.get("field_options") or {}).get("choices")
    if options:
        data["options"] = [{"value": o["value"], "label": o["label"]} for o in options]
    return data


def _codes(view: dict) -> list[tuple[str, str]]:
    return [(p["level"], p["code"]) for p in view["problems"]]


class TestLoop:
    def test_only_screen_parts_that_come_back(self):
        section, block = ("section", uuid.uuid4()), ("block", uuid.uuid4())
        type_a, type_b = ("content_type", uuid.uuid4()), ("content_type", uuid.uuid4())
        # 유형끼리 서로 참조(관련 서비스)는 그대로 둔다
        graph = {type_a: {type_b}, type_b: {type_a}}
        assert closes_loop(graph, type_a, [type_b]) is False
        assert closes_loop(graph, section, [type_a]) is False
        # 섹션 → 블록 → … → 섹션 으로 돌아오면 고리
        graph = {block: {type_a}, type_a: {section}}
        assert closes_loop(graph, section, [block]) is True
        assert closes_loop(graph, section, [section]) is True

    async def test_saving_a_loop_is_blocked(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, monkeypatch
    ):
        t = await _service_type(client, auth_headers)
        section_id = await _widget(contents_on["id"])

        async def looping(_db, _tenant_id):
            return {
                ("content_type", uuid.UUID(t["id"])): {
                    ("section", uuid.UUID(section_id))
                }
            }

        monkeypatch.setattr(content_reference, "graph", looping)
        resp = await _put(
            client,
            auth_headers,
            section_id,
            {
                "mode": "content",
                "source": {"kind": "content_type", "id": t["id"]},
                "mapping": dict(CARDS),
            },
        )
        assert resp.status_code == 400
        assert "고리" in resp.json()["error"]["message"]


class TestSourceChanges:
    async def test_field_removed_type_changed_and_impact(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        t = await _service_type(client, auth_headers)
        await _item(client, auth_headers, t["id"], title="임플란트")
        section_id = await _widget(contents_on["id"])
        view = await _connect(
            client,
            auth_headers,
            section_id,
            t["id"],
            mapping={"title": "field:card_title", "link_url": "field:detail"},
        )
        assert view["problems"] == []

        # 참조 표에 매핑이 남아 T-278 영향 분석이 '매핑한 위젯'을 센다
        async with await _session() as session:
            await content_reference.sync(session, uuid.UUID(contents_on["id"]))
            await session.commit()
            ref = (
                await session.execute(
                    select(ContentReference).where(
                        ContentReference.source_id == uuid.UUID(section_id),
                        ContentReference.deleted_at.is_(None),
                    )
                )
            ).scalar_one()
        assert ref.mapping == {"title": "card_title", "link_url": "detail"}
        fields = (await client.get(f"{_URL}/{t['id']}", headers=auth_headers)).json()[
            "data"
        ]["fields"]
        kept = [
            _input(f) for f in fields if f["field_key"] not in ("card_title", "detail")
        ]
        detail = _input(next(f for f in fields if f["field_key"] == "detail"))
        impact = await client.post(
            f"{_URL}/{t['id']}/fields/impact",
            headers=auth_headers,
            json={"fields": [*kept, {**detail, "field_type": "TEXT"}]},
        )
        assert impact.status_code == 200, impact.text
        changes = impact.json()["data"]["changes"]
        removed = next(c for c in changes if c.get("field_key") == "card_title")
        assert removed["widgets"] == 1

        # 실제로 칸을 지우고 링크 칸 종류를 바꾸면 — 필수 자리는 오류, 나머지는 경고
        saved = await client.put(
            f"{_URL}/{t['id']}/fields",
            headers=auth_headers,
            json={"fields": [*kept, {**detail, "field_type": "TEXT"}]},
        )
        assert saved.status_code == 200, saved.text
        view = await _view(client, auth_headers, section_id)
        assert ("error", "MAPPING_MISSING") in _codes(view)
        assert ("warning", "MAPPING_TYPE") in _codes(view)
        # 발행 전 검사에도 같은 문제 — 오류라 발행을 막는다
        async with await _session() as session:
            issues = await page_check.check_pages(
                session, uuid.UUID(contents_on["id"]), ["home"]
            )
        mine = [i for i in issues if i["section_id"] == section_id]
        assert {i["code"] for i in page_check.errors_of(mine)} == {"MAPPING_MISSING"}
        # 연결한 위젯은 직접 입력 카드가 비어도 '필수 칸' 오류가 아니다
        assert "REQUIRED_EMPTY" not in {i["code"] for i in mine}

    async def test_inactive_empty_filter_and_deleted_board(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        t = await _service_type(client, auth_headers)
        section_id = await _widget(contents_on["id"])
        category = await client.post(
            f"/api/v1/contents/types/{t['id']}/categories",
            headers=auth_headers,
            json={"name": "진료"},
        )
        view = await _connect(
            client,
            auth_headers,
            section_id,
            t["id"],
            category_id=category.json()["data"]["id"],
        )
        # 공개 콘텐츠가 없다 — 빈 결과 경고
        assert _codes(view) == [("warning", "REF_EMPTY")]
        await client.delete(
            f"/api/v1/contents/categories/{category.json()['data']['id']}",
            headers=auth_headers,
        )
        assert ("warning", "FILTER_GONE") in _codes(
            await _view(client, auth_headers, section_id)
        )
        await client.patch(
            f"{_URL}/{t['id']}", headers=auth_headers, json={"is_active": False}
        )
        assert ("warning", "REF_INACTIVE") in _codes(
            await _view(client, auth_headers, section_id)
        )

        board = (
            await client.post(
                BOARDS, json={"name": "소식", "slug": "news"}, headers=auth_headers
            )
        ).json()["data"]
        faq_id = await _widget(contents_on["id"], "FAQ")
        resp = await _put(
            client,
            auth_headers,
            faq_id,
            {
                "mode": "content",
                "source": {"kind": "board", "id": board["id"]},
                "mapping": {"question": "title", "answer": "summary"},
            },
        )
        assert resp.status_code == 200, resp.text
        # 게시판 사용 위치에 연결한 위젯도
        usage = await client.get(f"{BOARDS}/{board['id']}/usage", headers=auth_headers)
        assert faq_id in {u["section_id"] for u in usage.json()["data"]}
        deleted = await client.delete(f"{BOARDS}/{board['id']}", headers=auth_headers)
        assert deleted.status_code in (200, 204), deleted.text
        view = await _view(client, auth_headers, faq_id)
        assert _codes(view) == [("error", "REF_DELETED")]


class TestUsage:
    async def test_type_usage_lists_widget_and_blocks_trash(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        t = await _service_type(client, auth_headers)
        section_id = await _widget(contents_on["id"])
        await _connect(client, auth_headers, section_id, t["id"])
        usage = await client.get(f"{_URL}/{t['id']}/usage", headers=auth_headers)
        assert usage.status_code == 200, usage.text
        assert [u["section_id"] for u in usage.json()["data"]] == [section_id]
        trash = await client.delete(f"{_URL}/{t['id']}", headers=auth_headers)
        assert trash.status_code == 409
        # 직접 입력으로 돌리면 더는 쓰는 곳이 아니다
        await _put(client, auth_headers, section_id, {"mode": "manual"})
        usage = await client.get(f"{_URL}/{t['id']}/usage", headers=auth_headers)
        assert usage.json()["data"] == []


class TestDetach:
    async def test_local_copy_then_manual(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        t = await _service_type(client, auth_headers)
        await _item(
            client,
            auth_headers,
            t["id"],
            title="임플란트",
            data={"card_title": "상담", "detail": "https://ex.com/i"},
        )
        section_id = await _widget(
            contents_on["id"], cards=json.dumps([{"title": "옛 카드"}])
        )
        not_yet = await client.post(
            f"{SECTIONS}/{section_id}/data-source/detach", headers=auth_headers
        )
        assert not_yet.status_code == 409
        await _connect(client, auth_headers, section_id, t["id"])
        resp = await client.post(
            f"{SECTIONS}/{section_id}/data-source/detach", headers=auth_headers
        )
        assert resp.status_code == 200, resp.text
        view = resp.json()["data"]
        assert view["data_source"]["mode"] == "manual"
        assert view["data_source"]["source"]["id"] == t["id"]
        [section] = await _public_sections(contents_on["id"])
        cards = json.loads(_setting(section, "cards") or "[]")
        assert cards[0]["title"] == "임플란트"
        assert cards[0]["description"] == "상담"
        assert cards[0]["link_url"] == "https://ex.com/i"

    async def test_board_post_links_survive_copy(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        board = (
            await client.post(
                BOARDS, json={"name": "소식", "slug": "news"}, headers=auth_headers
            )
        ).json()["data"]
        post = await client.post(
            f"{BOARDS}/{board['id']}/posts",
            json={
                "title": "행사",
                "body": [{"type": "p", "text": "본문"}],
                "status": "PUBLISHED",
            },
            headers=auth_headers,
        )
        post_id = post.json()["data"]["id"]
        section_id = await _widget(contents_on["id"])
        await _put(
            client,
            auth_headers,
            section_id,
            {
                "mode": "content",
                "source": {"kind": "board", "id": board["id"]},
                "mapping": {"title": "title", "link_url": "url"},
            },
        )
        resp = await client.post(
            f"{SECTIONS}/{section_id}/data-source/detach", headers=auth_headers
        )
        assert resp.status_code == 200, resp.text
        [section] = await _public_sections(contents_on["id"])
        cards = json.loads(_setting(section, "cards") or "[]")
        assert cards == [
            {
                "title": "행사",
                "description": "",
                "image_url": "",
                "image_alt": "",
                "link_url": f"post:news:{post_id}",
            }
        ]
        # 지운 게시판 — 읽을 수 없어 복사도 못 한다
        await _put(
            client,
            auth_headers,
            section_id,
            {
                "mode": "content",
                "source": {"kind": "board", "id": board["id"]},
                "mapping": {"title": "title"},
            },
        )
        await _sql(
            "UPDATE boards SET deleted_at = now() WHERE id = :id", {"id": board["id"]}
        )
        gone = await client.post(
            f"{SECTIONS}/{section_id}/data-source/detach", headers=auth_headers
        )
        assert gone.status_code == 409
