"""콘텐츠 참조 · 반복 그룹 칸 · 스키마 버전 · 변경 영향 (T-278, 계획서 v2.0 V3-14)."""

import importlib.util
import json
import uuid
from pathlib import Path

from httpx import AsyncClient

from tests.test_content_section import _public, _save, _section
from tests.test_content_types import (
    _URL,
    _sql,
    contents_on,  # noqa: F401 (픽스처)
)
from tests.test_rls import tenant_b, tenant_b_headers  # noqa: F401 (픽스처)

ITEMS = "/api/v1/contents/items"


async def _type(client: AsyncClient, headers: dict, key: str, name: str = "유형"):
    resp = await client.post(
        _URL, headers=headers, json={"name": name, "type_key": key}
    )
    assert resp.status_code == 201, resp.text
    return resp.json()["data"]


async def _fields(client: AsyncClient, headers: dict, type_id: str, fields: list):
    return await client.put(
        f"{_URL}/{type_id}/fields", headers=headers, json={"fields": fields}
    )


async def _impact(client: AsyncClient, headers: dict, type_id: str, fields: list):
    return await client.post(
        f"{_URL}/{type_id}/fields/impact", headers=headers, json={"fields": fields}
    )


async def _item(
    client: AsyncClient,
    headers: dict,
    type_id: str,
    title: str = "항목",
    data: dict | None = None,
    status: str = "PUBLISHED",
):
    return await client.post(
        ITEMS,
        headers=headers,
        json={"type_id": type_id, "title": title, "status": status, "data": data or {}},
    )


async def _ok_item(
    client, headers, type_id, title="항목", data=None, status="PUBLISHED"
):
    resp = await _item(client, headers, type_id, title, data, status)
    assert resp.status_code == 201, resp.text
    return resp.json()["data"]


def _inputs(view: dict, **changes: dict) -> list[dict]:
    """저장된 칸 → 저장 요청 모양 (키별로 바꿀 값)."""
    result = []
    for f in view["fields"]:
        options = f["field_options"]
        row = {
            "id": f["id"],
            "label": f["label"],
            "field_type": f["field_type"],
            "is_required": f["is_required"],
        }
        if "choices" in options:
            row["options"] = options["choices"]
        if "target_type_id" in options:
            row["target_type_id"] = options["target_type_id"]
            row["multiple"] = options["multiple"]
        if "sub_fields" in options:
            row["sub_fields"] = [
                {
                    "key": s["key"],
                    "label": s["label"],
                    "field_type": s["field_type"],
                    "is_required": s["is_required"],
                    **({"options": s["choices"]} if "choices" in s else {}),
                }
                for s in options["sub_fields"]
            ]
        row.update(changes.get(f["field_key"], {}))
        result.append(row)
    return result


GROUP = {
    "field_key": "steps",
    "label": "진행 단계",
    "field_type": "GROUP",
    "sub_fields": [
        {"key": "name", "label": "단계", "field_type": "TEXT", "is_required": True},
        {"key": "days", "label": "기간", "field_type": "NUMBER"},
        {
            "key": "level",
            "label": "난이도",
            "field_type": "SELECT",
            "options": [
                {"value": "e", "label": "쉬움"},
                {"value": "h", "label": "어려움"},
            ],
        },
    ],
}


class TestReferenceField:
    async def _pair(self, client: AsyncClient, headers: dict, multiple: bool = True):
        doctor = await _type(client, headers, "doctor", "의료진")
        service = await _type(client, headers, "service", "진료 과목")
        resp = await _fields(
            client,
            headers,
            service["id"],
            [
                {
                    "field_key": "doctors",
                    "label": "담당 의료진",
                    "field_type": "REFERENCE",
                    "target_type_id": doctor["id"],
                    "multiple": multiple,
                }
            ],
        )
        assert resp.status_code == 200, resp.text
        return doctor, resp.json()["data"]

    async def test_definition_needs_live_target(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
        tenant_b: dict,  # noqa: F811
    ):
        t = await _type(client, auth_headers, "service")
        missing = await _fields(
            client,
            auth_headers,
            t["id"],
            [{"label": "참조", "field_type": "REFERENCE"}],
        )
        assert missing.status_code == 400
        assert missing.json()["error"]["field"] == "fields.0.target_type_id"

        other_id = str(uuid.uuid4())
        await _sql(
            "INSERT INTO content_types (id, tenant_id, type_key, name, description,"
            " display_order, created_at, updated_at)"
            " VALUES (:id, :t, 'other', '남의 유형', '', 0, now(), now())",
            {"id": other_id, "t": tenant_b["tenant_id"]},
        )
        foreign = await _fields(
            client,
            auth_headers,
            t["id"],
            [{"label": "참조", "field_type": "REFERENCE", "target_type_id": other_id}],
        )
        assert foreign.status_code == 400

        # 자기 유형을 고를 수 있다 (관련 서비스)
        own = await _fields(
            client,
            auth_headers,
            t["id"],
            [{"label": "관련", "field_type": "REFERENCE", "target_type_id": t["id"]}],
        )
        assert own.status_code == 200, own.text
        options = own.json()["data"]["fields"][0]["field_options"]
        assert options == {"target_type_id": t["id"], "multiple": False}

    async def test_values_are_checked(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
    ):
        doctor, service = await self._pair(client, auth_headers)
        kim = await _ok_item(client, auth_headers, doctor["id"], "김원장")
        lee = await _ok_item(client, auth_headers, doctor["id"], "이원장")

        item = await _ok_item(
            client,
            auth_headers,
            service["id"],
            "치과",
            {"doctors": [kim["id"], lee["id"], kim["id"].upper()]},
        )
        assert item["data"]["doctors"] == [kim["id"], lee["id"]]

        wrong_type = await _item(
            client, auth_headers, service["id"], data={"doctors": [item["id"]]}
        )
        assert wrong_type.status_code == 400
        assert wrong_type.json()["error"]["field"] == "data.doctors"
        unknown = await _item(
            client, auth_headers, service["id"], data={"doctors": [str(uuid.uuid4())]}
        )
        assert unknown.status_code == 400
        bad = await _item(client, auth_headers, service["id"], data={"doctors": [1]})
        assert bad.status_code == 400

        # 휴지통 콘텐츠는 새로 고를 수 없다
        await client.delete(f"{ITEMS}/{lee['id']}", headers=auth_headers)
        trashed = await _item(
            client, auth_headers, service["id"], data={"doctors": [lee["id"]]}
        )
        assert trashed.status_code == 400

    async def test_single_and_self(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
    ):
        t = await _type(client, auth_headers, "service")
        resp = await _fields(
            client,
            auth_headers,
            t["id"],
            [
                {
                    "field_key": "related",
                    "label": "관련",
                    "field_type": "REFERENCE",
                    "target_type_id": t["id"],
                }
            ],
        )
        assert resp.status_code == 200
        a = await _ok_item(client, auth_headers, t["id"], "가")
        b = await _ok_item(client, auth_headers, t["id"], "나")
        two = await _item(
            client, auth_headers, t["id"], data={"related": [a["id"], b["id"]]}
        )
        assert two.status_code == 400
        assert "하나만" in two.json()["error"]["message"]
        # 글자 하나로 보내도 목록으로 저장
        one = await _ok_item(client, auth_headers, t["id"], "다", {"related": a["id"]})
        assert one["data"]["related"] == [a["id"]]

        itself = await client.patch(
            f"{ITEMS}/{a['id']}",
            headers=auth_headers,
            json={"data": {"related": [a["id"]]}},
        )
        assert itself.status_code == 400
        assert itself.json()["error"]["field"] == "data.related"
        # 서로 가리키는 것(순환)은 된다 — 홈페이지는 한 단계만 펼친다
        ab = await client.patch(
            f"{ITEMS}/{a['id']}",
            headers=auth_headers,
            json={"data": {"related": [b["id"]]}},
        )
        ba = await client.patch(
            f"{ITEMS}/{b['id']}",
            headers=auth_headers,
            json={"data": {"related": [a["id"]]}},
        )
        assert (ab.status_code, ba.status_code) == (200, 200)
        public = await client.get(_public(contents_on["slug"], t["id"]))
        assert public.status_code == 200

    async def test_public_shows_only_visible_targets(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
    ):
        doctor, service = await self._pair(client, auth_headers)
        kim = await _ok_item(client, auth_headers, doctor["id"], "김원장")
        draft = await _ok_item(
            client, auth_headers, doctor["id"], "초안", status="DRAFT"
        )
        gone = await _ok_item(client, auth_headers, doctor["id"], "지움")
        await _ok_item(
            client,
            auth_headers,
            service["id"],
            "치과",
            {"doctors": [gone["id"], kim["id"], draft["id"]]},
        )
        await client.delete(f"{ITEMS}/{gone['id']}", headers=auth_headers)

        items = (await client.get(_public(contents_on["slug"], service["id"]))).json()[
            "data"
        ]
        field = items[0]["fields"][0]
        assert field["field_type"] == "REFERENCE"
        assert [v["title"] for v in field["value"]] == ["김원장"]
        assert set(field["value"][0]) == {"id", "title", "summary", "thumbnail"}

        # 참조한 유형을 끄면 칸이 빠진다
        await client.patch(
            f"{_URL}/{doctor['id']}", headers=auth_headers, json={"is_active": False}
        )
        items = (await client.get(_public(contents_on["slug"], service["id"]))).json()[
            "data"
        ]
        assert items[0]["fields"] == []

    async def test_target_type_cannot_be_trashed_while_referenced(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
    ):
        doctor, service = await self._pair(client, auth_headers)
        blocked = await client.delete(f"{_URL}/{doctor['id']}", headers=auth_headers)
        assert blocked.status_code == 409
        assert "참조" in blocked.json()["error"]["message"]
        await _fields(client, auth_headers, service["id"], [])
        ok = await client.delete(f"{_URL}/{doctor['id']}", headers=auth_headers)
        assert ok.status_code == 200

    async def test_changes_blocked_by_values(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
    ):
        doctor, service = await self._pair(client, auth_headers)
        other = await _type(client, auth_headers, "nurse")
        kim = await _ok_item(client, auth_headers, doctor["id"], "김")
        lee = await _ok_item(client, auth_headers, doctor["id"], "이")
        await _ok_item(
            client,
            auth_headers,
            service["id"],
            data={"doctors": [kim["id"], lee["id"]]},
        )

        retarget = await _fields(
            client,
            auth_headers,
            service["id"],
            _inputs(service, doctors={"target_type_id": other["id"]}),
        )
        assert retarget.status_code == 409
        assert retarget.json()["error"]["field"] == "fields.0.target_type_id"
        single = await _fields(
            client,
            auth_headers,
            service["id"],
            _inputs(service, doctors={"multiple": False}),
        )
        assert single.status_code == 409
        assert single.json()["error"]["field"] == "fields.0.multiple"


class TestGroupField:
    async def test_definition(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
    ):
        t = await _type(client, auth_headers, "course")
        empty = await _fields(
            client, auth_headers, t["id"], [{"label": "단계", "field_type": "GROUP"}]
        )
        assert empty.status_code == 400
        assert empty.json()["error"]["field"] == "fields.0.sub_fields"
        no_choice = await _fields(
            client,
            auth_headers,
            t["id"],
            [
                {
                    "label": "단계",
                    "field_type": "GROUP",
                    "sub_fields": [
                        {"key": "lv", "label": "난이도", "field_type": "SELECT"}
                    ],
                }
            ],
        )
        assert no_choice.status_code == 400
        assert no_choice.json()["error"]["field"] == "fields.0.sub_fields.0.options"
        twice = await _fields(
            client,
            auth_headers,
            t["id"],
            [
                {
                    "label": "단계",
                    "field_type": "GROUP",
                    "sub_fields": [
                        {"key": "aa", "label": "가", "field_type": "TEXT"},
                        {"key": "aa", "label": "나", "field_type": "TEXT"},
                    ],
                }
            ],
        )
        assert twice.status_code == 400
        nested = await _fields(
            client,
            auth_headers,
            t["id"],
            [
                {
                    "label": "단계",
                    "field_type": "GROUP",
                    "sub_fields": [{"key": "aa", "label": "가", "field_type": "GROUP"}],
                }
            ],
        )
        assert nested.status_code == 400

        ok = await _fields(client, auth_headers, t["id"], [GROUP])
        assert ok.status_code == 200, ok.text
        subs = ok.json()["data"]["fields"][0]["field_options"]["sub_fields"]
        assert [s["key"] for s in subs] == ["name", "days", "level"]
        assert subs[2]["choices"][1] == {"value": "h", "label": "어려움"}

    async def test_values_and_public(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
    ):
        t = await _type(client, auth_headers, "course")
        await _fields(client, auth_headers, t["id"], [GROUP])
        item = await _ok_item(
            client,
            auth_headers,
            t["id"],
            data={
                "steps": [
                    {"name": "  상담 ", "days": 1, "level": "e"},
                    {"name": "", "days": None},
                    {"name": "시술", "level": "h"},
                ]
            },
        )
        assert item["data"]["steps"] == [
            {"name": "상담", "days": 1, "level": "e"},
            {"name": "시술", "level": "h"},
        ]

        missing = await _item(
            client, auth_headers, t["id"], data={"steps": [{"days": 2}]}
        )
        assert missing.status_code == 400
        assert missing.json()["error"]["message"].startswith("1번째 줄 단계")
        unknown = await _item(
            client, auth_headers, t["id"], data={"steps": [{"name": "가", "x": 1}]}
        )
        assert unknown.status_code == 400
        wrong = await _item(
            client,
            auth_headers,
            t["id"],
            data={"steps": [{"name": "가", "level": "z"}]},
        )
        assert wrong.status_code == 400
        many = await _item(
            client, auth_headers, t["id"], data={"steps": [{"name": "가"}] * 31}
        )
        assert many.status_code == 400

        items = (await client.get(_public(contents_on["slug"], t["id"]))).json()["data"]
        rows = items[0]["fields"][0]["value"]
        assert items[0]["fields"][0]["field_type"] == "GROUP"
        assert [[(c["key"], c["value"]) for c in row] for row in rows] == [
            [("name", "상담"), ("days", 1), ("level", "쉬움")],
            [("name", "시술"), ("level", "어려움")],
        ]

    async def test_sub_changes_blocked_by_values(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
    ):
        t = await _type(client, auth_headers, "course")
        view = (await _fields(client, auth_headers, t["id"], [GROUP])).json()["data"]
        await _ok_item(
            client,
            auth_headers,
            t["id"],
            data={"steps": [{"name": "가", "level": "h"}]},
        )
        subs = _inputs(view)[0]["sub_fields"]

        retyped = [dict(s) for s in subs]
        retyped[0]["field_type"] = "NUMBER"
        resp = await _fields(
            client, auth_headers, t["id"], _inputs(view, steps={"sub_fields": retyped})
        )
        assert resp.status_code == 409
        assert resp.json()["error"]["field"] == "fields.0.sub_fields"

        no_hard = [dict(s) for s in subs]
        no_hard[2]["options"] = [{"value": "e", "label": "쉬움"}]
        resp = await _fields(
            client, auth_headers, t["id"], _inputs(view, steps={"sub_fields": no_hard})
        )
        assert resp.status_code == 409

        # 값이 없는 칸(기간)은 종류를 바꿀 수 있고, 칸을 빼도 된다
        days_retyped = [dict(s) for s in subs]
        days_retyped[1]["field_type"] = "TEXT"
        resp = await _fields(
            client,
            auth_headers,
            t["id"],
            _inputs(view, steps={"sub_fields": days_retyped[:1] + days_retyped[1:2]}),
        )
        assert resp.status_code == 200, resp.text


class TestSchemaVersion:
    async def test_versions_follow_field_changes(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
    ):
        t = await _type(client, auth_headers, "team")
        assert t["schema_version"] == 1
        view = (
            await _fields(
                client,
                auth_headers,
                t["id"],
                [
                    {"field_key": "role", "label": "직책", "field_type": "TEXT"},
                    {"field_key": "photo", "label": "사진", "field_type": "IMAGE"},
                ],
            )
        ).json()["data"]
        assert view["schema_version"] == 2

        same = (await _fields(client, auth_headers, t["id"], _inputs(view))).json()[
            "data"
        ]
        assert same["schema_version"] == 2

        inputs = _inputs(view, role={"label": "역할", "is_required": True})
        changed = (await _fields(client, auth_headers, t["id"], inputs[::-1])).json()[
            "data"
        ]
        assert changed["schema_version"] == 3

        resp = await client.get(f"{_URL}/{t['id']}/schemas", headers=auth_headers)
        assert resp.status_code == 200, resp.text
        data = resp.json()["data"]
        assert data["current"] == 3
        assert [v["version"] for v in data["versions"]] == [3, 2, 1]
        latest = data["versions"][0]
        assert latest["field_count"] == 2
        assert latest["author_email"]
        assert {(c["kind"], c["field_key"]) for c in latest["changes"]} == {
            ("label_changed", "role"),
            ("required_on", "role"),
            ("reordered", None),
        }
        label = next(c for c in latest["changes"] if c["kind"] == "label_changed")
        assert (label["label"], label["detail"]) == ("역할", "직책")
        assert [c["kind"] for c in data["versions"][1]["changes"]] == ["added", "added"]
        assert data["versions"][2]["changes"] == []

        removed = (
            await _fields(client, auth_headers, t["id"], _inputs(changed)[:1])
        ).json()["data"]
        assert removed["schema_version"] == 4

        copy = await client.post(
            f"{_URL}/{t['id']}/duplicate", headers=auth_headers, json={}
        )
        assert copy.json()["data"]["schema_version"] == 1
        copied = await client.get(
            f"{_URL}/{copy.json()['data']['id']}/schemas", headers=auth_headers
        )
        assert copied.json()["data"]["versions"][0]["field_count"] == 1

    async def test_other_tenant_cannot_read(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
        tenant_b_headers: dict,  # noqa: F811
    ):
        t = await _type(client, auth_headers, "team")
        resp = await client.get(f"{_URL}/{t['id']}/schemas", headers=tenant_b_headers)
        assert resp.status_code in (403, 404)
        resp = await _impact(client, tenant_b_headers, t["id"], [])
        assert resp.status_code in (403, 404)


class TestImpact:
    async def _setup(self, client: AsyncClient, headers: dict, tenant_id: str):
        t = await _type(client, headers, "team")
        view = (
            await _fields(
                client,
                headers,
                t["id"],
                [
                    {"field_key": "role", "label": "직책", "field_type": "TEXT"},
                    {
                        "field_key": "kind",
                        "label": "분류",
                        "field_type": "SELECT",
                        "options": [
                            {"value": "a", "label": "가"},
                            {"value": "b", "label": "나"},
                        ],
                    },
                    {"field_key": "memo", "label": "메모", "field_type": "TEXT"},
                ],
            )
        ).json()["data"]
        await _ok_item(client, headers, t["id"], "공개", {"role": "원장", "kind": "a"})
        await _ok_item(
            client, headers, t["id"], "초안", {"role": "실장"}, status="DRAFT"
        )
        await _ok_item(client, headers, t["id"], "빈 칸", {"kind": "b"})
        return t, view

    async def test_counts_without_saving(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
    ):
        t, view = await self._setup(client, auth_headers, contents_on["id"])
        sid = await _section(contents_on["id"])
        assert (
            await _save(client, auth_headers, sid, content_type=t["id"])
        ).status_code == 200
        # 위젯 매핑 (V3-18) — 제목 자리에 직책 칸
        await _sql(
            "UPDATE content_references SET mapping = CAST(:m AS jsonb)"
            " WHERE source_id = :s",
            {"m": json.dumps({"title": "role"}), "s": sid},
        )

        inputs = _inputs(
            view,
            kind={"options": [{"value": "b", "label": "나"}]},
            memo={"is_required": True},
        )
        resp = await _impact(client, auth_headers, t["id"], [inputs[1], inputs[2]])
        assert resp.status_code == 200, resp.text
        data = resp.json()["data"]
        assert (data["current_version"], data["next_version"]) == (2, 3)
        assert [s["section_id"] for s in data["sections"]] == [sid]
        by_kind = {(c["kind"], c["field_key"]): c for c in data["changes"]}

        removed = by_kind[("removed", "role")]
        assert (removed["items"], removed["published_items"], removed["widgets"]) == (
            2,
            1,
            1,
        )
        assert removed["blocking"] is False
        options = by_kind[("options_removed", "kind")]
        assert (options["items"], options["detail"]) == (1, "가")
        assert options["blocking"] is True
        assert options["message"]
        required = by_kind[("required_on", "memo")]
        assert (required["items"], required["published_items"]) == (3, 2)
        assert data["blocked"] is True

        # 저장하지 않았다
        after = (await client.get(f"{_URL}/{t['id']}", headers=auth_headers)).json()[
            "data"
        ]
        assert after["schema_version"] == 2
        assert [f["field_key"] for f in after["fields"]] == ["role", "kind", "memo"]
        assert after["fields"][1]["field_options"]["choices"][0]["value"] == "a"

    async def test_type_change_blocked_and_no_change(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
    ):
        t, view = await self._setup(client, auth_headers, contents_on["id"])
        same = (await _impact(client, auth_headers, t["id"], _inputs(view))).json()[
            "data"
        ]
        assert same["changes"] == []
        assert same["next_version"] == same["current_version"] == 2

        retyped = await _impact(
            client, auth_headers, t["id"], _inputs(view, role={"field_type": "NUMBER"})
        )
        change = retyped.json()["data"]["changes"][0]
        assert (change["kind"], change["blocking"], change["items"]) == (
            "type_changed",
            True,
            2,
        )
        # 값이 없는 칸은 바꿀 수 있다
        memo = await _impact(
            client, auth_headers, t["id"], _inputs(view, memo={"field_type": "NUMBER"})
        )
        assert memo.json()["data"]["blocked"] is False

        invalid = await _impact(
            client, auth_headers, t["id"], _inputs(view, kind={"options": []})
        )
        assert invalid.status_code == 400
        assert invalid.json()["error"]["field"].startswith("fields.1")

    async def test_group_sub_removed_counts(
        self,
        client: AsyncClient,
        auth_headers: dict,
        contents_on: dict,  # noqa: F811
    ):
        t = await _type(client, auth_headers, "course")
        view = (await _fields(client, auth_headers, t["id"], [GROUP])).json()["data"]
        await _ok_item(
            client, auth_headers, t["id"], data={"steps": [{"name": "가", "days": 3}]}
        )
        await _ok_item(client, auth_headers, t["id"], data={"steps": [{"name": "나"}]})
        subs = _inputs(view)[0]["sub_fields"]
        resp = await _impact(
            client,
            auth_headers,
            t["id"],
            _inputs(view, steps={"sub_fields": [subs[0], subs[2]]}),
        )
        change = resp.json()["data"]["changes"][0]
        assert (change["kind"], change["detail"], change["items"]) == (
            "sub_removed",
            "기간",
            1,
        )
        assert change["blocking"] is False


async def test_migration_snapshot_matches_service(
    client: AsyncClient,
    auth_headers: dict,
    contents_on: dict,  # noqa: F811
):
    """0071 이 만든 버전 1 과 서비스 스냅샷이 같다 — 첫 저장이 헛버전을 만들지 않게."""
    path = (
        Path(__file__).parents[1]
        / "alembic"
        / "versions"
        / "0071_content_type_schemas.py"
    )
    spec = importlib.util.spec_from_file_location("migration_0071", path)
    assert spec and spec.loader
    migration = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(migration)

    t = await _type(client, auth_headers, "mig")
    await _fields(
        client,
        auth_headers,
        t["id"],
        [
            {
                "field_key": "role",
                "label": "직책",
                "field_type": "TEXT",
                "help_text": "도움",
            },
            {
                "field_key": "kind",
                "label": "분류",
                "field_type": "SELECT",
                "options": [{"value": "a", "label": "가"}],
                "default_value": "a",
            },
            GROUP,
        ],
    )
    rows = await _sql(
        f"SELECT {migration.FIELD_SNAPSHOT} FROM content_type_fields f"
        " WHERE f.type_id = :t AND f.deleted_at IS NULL ORDER BY f.display_order",
        {"t": t["id"]},
    )
    stored = await _sql(
        "SELECT fields FROM content_type_schemas WHERE type_id = :t"
        " ORDER BY version DESC LIMIT 1",
        {"t": t["id"]},
    )
    assert [r[0] for r in rows] == stored[0][0]
