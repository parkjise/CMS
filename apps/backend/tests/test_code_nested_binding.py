"""T-347 코드형 목록 안 목록 블록 데이터 연결 — 다이나 연혁 · 고객사(파트너).

- 콘텐츠 항목 하나가 한 줄 → 블록 칸 모양(연도 › 월 › 사건, 묶음 › 회사)으로 묶는다
- 연혁 구간 탭은 4년씩 자동, 강조는 예 · 아니오 칸만
- 고객사 묶음은 콘텐츠 카테고리, 아이콘은 직접 입력해 둔 같은 이름 묶음 것
- 연결 중 잠그는 칸 · 연결 해제(복사)도 묶은 모양으로
"""

# ruff: noqa: F811 (픽스처 인자)

import json

from httpx import AsyncClient

from app.services import data_binding
from tests.test_code_data_binding import (
    SECTIONS,
    _apply,
    _block,
    _clear_list_cache,
    _public,
    _put,
    _rows,
    _setting,
    no_purge,  # noqa: F401 (픽스처)
    templates,  # noqa: F401 (픽스처)
)
from tests.test_content_category_ai import _category
from tests.test_content_history import _item
from tests.test_content_types import _URL, contents_on  # noqa: F401 (픽스처)


def _history_rows() -> list[dict[str, str]]:
    return [
        {"year": "2014", "month": "3", "event": "창립", "highlight": "true"},
        {"year": "2026", "month": "10", "event": "새 홈페이지", "highlight": ""},
        {"year": "2026", "month": "10", "event": "고객 조사", "highlight": ""},
        {"year": "2026", "month": "", "event": "연중 행사", "highlight": ""},
        {"year": "2020", "month": "7", "event": "2호점", "image_url": "/a.jpg"},
        {"year": "", "month": "1", "event": "연도 없음"},
        {"year": "2021", "month": "1", "event": "  "},
    ]


class TestShape:
    def test_history_groups_year_month_and_ranges(self):
        shaped = data_binding.history_shape(_history_rows(), {})
        years = json.loads(shaped["years"])
        assert [y["year"] for y in years] == [2026, 2020, 2014]
        assert years[0]["months"] == [
            {
                "month": 10,
                "events": [
                    {"text": "새 홈페이지", "highlight": False},
                    {"text": "고객 조사", "highlight": False},
                ],
            },
            # 월이 없으면 0 — 화면은 월 글자 없이
            {"month": 0, "events": [{"text": "연중 행사", "highlight": False}]},
        ]
        assert years[1]["image_url"] == "/a.jpg"
        assert "image_url" not in years[0]
        assert years[2]["months"][0]["events"][0]["highlight"] is True
        assert json.loads(shaped["ranges"]) == [
            {"from": 2026, "to": 2026},
            {"from": 2022, "to": 2025},
            {"from": 2018, "to": 2021},
            {"from": 2014, "to": 2017},
        ]

    def test_history_empty(self):
        shaped = data_binding.history_shape([], {})
        assert json.loads(shaped["years"]) == []
        assert json.loads(shaped["ranges"]) == []

    def test_partner_groups_keep_icons(self):
        current = {
            "groups": json.dumps(
                [{"icon_class": "ri-car-line", "title": "완성차", "partners": []}]
            )
        }
        shaped = data_binding.partner_shape(
            [
                {"name": "A사", "logo_url": "/a.png", "group": "완성차"},
                {"name": "B사", "logo_url": "", "group": "반도체"},
                {"name": "C사", "logo_url": "", "group": "완성차"},
                {"name": "D사", "logo_url": "", "group": ""},
                {"name": " ", "logo_url": "", "group": "완성차"},
            ],
            current,
        )
        assert json.loads(shaped["groups"]) == [
            {
                "icon_class": "ri-car-line",
                "title": "완성차",
                "partners": [{"name": "A사", "logo_url": "/a.png"}, {"name": "C사"}],
            },
            {
                "icon_class": data_binding.PARTNER_ICON,
                "title": "반도체",
                "partners": [{"name": "B사"}],
            },
            {
                "icon_class": data_binding.PARTNER_ICON,
                "title": data_binding.PARTNER_GROUP_OTHER,
                "partners": [{"name": "D사"}],
            },
        ]


async def _preset(client: AsyncClient, headers: dict, preset: str) -> dict:
    resp = await client.post(_URL, headers=headers, json={"preset_key": preset})
    assert resp.status_code == 201, resp.text
    return resp.json()["data"]


async def _history_type(client: AsyncClient, headers: dict) -> dict:
    t = await _preset(client, headers, "history")
    for title, year, month, highlight, photo in (
        ("창립", 2014, 3, True, None),
        ("새 홈페이지", 2026, 10, False, "https://cdn.example.com/2026.webp"),
        ("2호점", 2020, 7, False, None),
    ):
        await _item(
            client,
            headers,
            t["id"],
            title=title,
            thumbnail_url=photo,
            data={"year": year, "month": month, "highlight": highlight},
        )
    return t


def _history_source(type_id: str, **over) -> dict:
    return {
        "mode": "content",
        "source": {"kind": "content_type", "id": type_id},
        "sort": "order",
        "limit": 60,
        "mapping": {
            "year": "field:year",
            "month": "field:month",
            "event": "title",
            "highlight": "field:highlight",
            "image_url": "thumbnail",
        },
        **over,
    }


class TestHistory:
    async def test_view_suggests_history_fields(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["hospital"])
        t = await _history_type(client, auth_headers)
        sid = await _block(contents_on["id"], "about-history", "HISTORY_TIMELINE", None)
        resp = await client.get(f"{SECTIONS}/{sid}/data-source", headers=auth_headers)
        assert resp.status_code == 200, resp.text
        data = resp.json()["data"]
        assert data["widget"]["label"] == "연혁"
        assert data["widget"]["max_limit"] == data_binding.HISTORY_MAX
        kinds = {s["key"]: s["kind"] for s in data["widget"]["slots"]}
        assert kinds["highlight"] == data_binding.KIND_FLAG
        source = next(s for s in data["sources"] if s["id"] == t["id"])
        assert source["suggested_mapping"] == {
            "year": "field:year",
            "month": "field:month",
            "event": "title",
            "highlight": "field:highlight",
            "image_url": "thumbnail",
        }

    async def test_connected_history_fills_years_and_ranges(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["hospital"])
        t = await _history_type(client, auth_headers)
        sid = await _block(contents_on["id"], "about-history", "HISTORY_TIMELINE", None)
        resp = await _put(client, auth_headers, sid, _history_source(t["id"]))
        assert resp.status_code == 200, resp.text
        public = (await _public(contents_on["id"]))[sid]
        years = json.loads(_setting(public, "years") or "[]")
        assert [y["year"] for y in years] == [2026, 2020, 2014]
        assert years[0]["image_url"] == "https://cdn.example.com/2026.webp"
        assert years[2]["months"] == [
            {"month": 3, "events": [{"text": "창립", "highlight": True}]}
        ]
        assert json.loads(_setting(public, "ranges") or "[]") == [
            {"from": 2026, "to": 2026},
            {"from": 2022, "to": 2025},
            {"from": 2018, "to": 2021},
            {"from": 2014, "to": 2017},
        ]
        assert public.bound_keys == ["ranges", "years"]
        # 제목 · 소개 글은 페이지 값 그대로
        assert _setting(public, "title")

        await _clear_list_cache(contents_on["id"])
        listed = (await client.get(SECTIONS, headers=auth_headers)).json()["data"]
        assert next(s for s in listed if s["id"] == sid)["bound_keys"] == [
            "ranges",
            "years",
        ]

    async def test_limit_and_flag_slot_rules(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["hospital"])
        t = await _history_type(client, auth_headers)
        sid = await _block(contents_on["id"], "about-history", "HISTORY_TIMELINE", None)
        over = await _put(client, auth_headers, sid, _history_source(t["id"], limit=61))
        assert over.status_code == 400
        # 예 · 아니오 칸은 강조 자리에만
        mapping = {**_history_source(t["id"])["mapping"], "event": "field:highlight"}
        wrong = await _put(
            client, auth_headers, sid, _history_source(t["id"], mapping=mapping)
        )
        assert wrong.status_code == 400
        assert "예 · 아니오" in wrong.text
        mapping = {**_history_source(t["id"])["mapping"], "highlight": "title"}
        wrong = await _put(
            client, auth_headers, sid, _history_source(t["id"], mapping=mapping)
        )
        assert wrong.status_code == 400

    async def test_detach_copies_shaped_values(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["hospital"])
        t = await _history_type(client, auth_headers)
        sid = await _block(contents_on["id"], "about-history", "HISTORY_TIMELINE", None)
        await _put(client, auth_headers, sid, _history_source(t["id"]))
        resp = await client.post(
            f"{SECTIONS}/{sid}/data-source/detach", headers=auth_headers
        )
        assert resp.status_code == 200, resp.text
        rows = {
            r["field_key"]: json.loads(r["field_value"])
            for r in await _rows(
                "SELECT field_key, field_value FROM section_settings"
                " WHERE section_id = :s AND field_key IN ('years', 'ranges')",
                {"s": sid},
            )
        }
        assert [y["year"] for y in rows["years"]] == [2026, 2020, 2014]
        assert rows["ranges"][-1] == {"from": 2014, "to": 2017}


class TestPartners:
    async def test_connected_partners_grouped_by_category(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["hospital"])
        t = await _preset(client, auth_headers, "partner")
        car = await _category(
            client, auth_headers, t["id"], "글로벌 완성차 및 전동화 파트너", None
        )
        chip = await _category(client, auth_headers, t["id"], "새 분야", None)
        for title, category, logo in (
            ("NOVA", car, "https://cdn.example.com/nova.png"),
            ("LUMEN", chip, None),
            ("ORION", car, None),
            ("SOLO", None, None),
        ):
            await _item(
                client,
                auth_headers,
                t["id"],
                title=title,
                category_id=category,
                thumbnail_url=logo,
            )
        sid = await _block(
            contents_on["id"], "portfolio-partners", "CONTENT_BLOCK", "corp-partners"
        )
        view = await client.get(f"{SECTIONS}/{sid}/data-source", headers=auth_headers)
        source = next(s for s in view.json()["data"]["sources"] if s["id"] == t["id"])
        assert source["suggested_mapping"] == {
            "name": "title",
            "logo_url": "thumbnail",
            "group": "category",
        }
        resp = await _put(
            client,
            auth_headers,
            sid,
            {
                "mode": "content",
                "source": {"kind": "content_type", "id": t["id"]},
                "sort": "order",
                "limit": 24,
                "mapping": source["suggested_mapping"],
            },
        )
        assert resp.status_code == 200, resp.text
        public = (await _public(contents_on["id"]))[sid]
        groups = json.loads(_setting(public, "groups") or "[]")
        assert [(g["title"], g["icon_class"]) for g in groups] == [
            # 샘플에 같은 이름 묶음이 있어 그 아이콘
            ("글로벌 완성차 및 전동화 파트너", "ri-car-line"),
            ("새 분야", data_binding.PARTNER_ICON),
            (data_binding.PARTNER_GROUP_OTHER, data_binding.PARTNER_ICON),
        ]
        assert groups[0]["partners"] == [
            {"name": "NOVA", "logo_url": "https://cdn.example.com/nova.png"},
            {"name": "ORION"},
        ]
        assert public.bound_keys == ["groups"]
