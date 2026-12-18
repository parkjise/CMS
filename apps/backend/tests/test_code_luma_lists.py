"""T-349 루마 의료진 · 진료 과목 · 문답 콘텐츠 연결.

- 루마는 연결 블록이 없었다 — 홈 의료진 · 의료진 소개 · 진료 과목 · 문답 2곳
- 약력처럼 '줄마다 한 항목'인 자리는 줄바꿈을 살린다 (다른 자리는 한 줄로)
"""

# ruff: noqa: F811 (픽스처 인자)

import json

from httpx import AsyncClient

from app.services import data_binding
from tests.test_code_data_binding import (
    SECTIONS,
    _apply,
    _block,
    _public,
    _put,
    _setting,
    no_purge,  # noqa: F401 (픽스처)
    templates,  # noqa: F401 (픽스처)
)
from tests.test_content_history import _item
from tests.test_content_types import _URL, contents_on  # noqa: F401 (픽스처)

CAREER = "○○대학교 졸업\n\n  보건복지부 인증   전문의 \n학회 정회원"


def test_keep_lines_trims_each_line():
    assert data_binding._keep_lines(CAREER) == (
        "○○대학교 졸업\n보건복지부 인증 전문의\n학회 정회원"
    )


async def _doctor_type(client: AsyncClient, headers: dict) -> dict:
    resp = await client.post(_URL, headers=headers, json={"preset_key": "team"})
    assert resp.status_code == 201, resp.text
    t = resp.json()["data"]
    fields = [
        {"id": f["id"], "label": f["label"], "field_type": f["field_type"]}
        for f in t["fields"]
    ] + [{"label": "약력", "field_key": "career", "field_type": "TEXTAREA"}]
    resp = await client.put(
        f"{_URL}/{t['id']}/fields", headers=headers, json={"fields": fields}
    )
    assert resp.status_code == 200, resp.text
    for name, role in (("김서윤", "대표원장"), ("김예진", "원장")):
        await _item(
            client,
            headers,
            t["id"],
            title=name,
            thumbnail_url="https://cdn.example.com/doc.webp",
            data={"role": role, "specialty": "보철", "career": CAREER},
        )
    return t


class TestLuma:
    async def test_doctors_keep_career_lines(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["luma"])
        t = await _doctor_type(client, auth_headers)
        sid = await _block(contents_on["id"], "home", "CONTENT_BLOCK", "doctors")
        view = await client.get(f"{SECTIONS}/{sid}/data-source", headers=auth_headers)
        assert view.status_code == 200, view.text
        data = view.json()["data"]
        assert data["widget"]["label"] == "의료진"
        source = next(s for s in data["sources"] if s["id"] == t["id"])
        assert source["suggested_mapping"]["name"] == "title"
        assert source["suggested_mapping"]["role"] == "field:role"
        mapping = {
            "image_url": "thumbnail",
            "role": "field:role",
            "name": "title",
            "field": "field:specialty",
            "career": "field:career",
        }
        resp = await _put(
            client,
            auth_headers,
            sid,
            {
                "mode": "content",
                "source": {"kind": "content_type", "id": t["id"]},
                "sort": "order",
                "limit": 6,
                "mapping": mapping,
            },
        )
        assert resp.status_code == 200, resp.text
        public = (await _public(contents_on["id"]))[sid]
        doctors = json.loads(_setting(public, "doctors") or "[]")
        assert [d["name"] for d in doctors] == ["김서윤", "김예진"]
        assert doctors[0]["career"].split("\n") == [
            "○○대학교 졸업",
            "보건복지부 인증 전문의",
            "학회 정회원",
        ]
        assert doctors[0]["field"] == "보철"
        assert public.bound_keys == ["doctors"]

        # 의료진 소개 페이지도 같은 유형으로
        profiles = await _block(
            contents_on["id"], "doctors", "CONTENT_BLOCK", "doctor-profiles"
        )
        resp = await _put(
            client,
            auth_headers,
            profiles,
            {
                "mode": "content",
                "source": {"kind": "content_type", "id": t["id"]},
                "sort": "order",
                "limit": 12,
                "mapping": {"name": "title", "career": "field:career"},
            },
        )
        assert resp.status_code == 200, resp.text
        public = (await _public(contents_on["id"]))[profiles]
        rows = json.loads(_setting(public, "profiles") or "[]")
        assert rows[1]["career"].count("\n") == 2

    async def test_faq_search_holds_more_than_default(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["luma"])
        resp = await client.post(_URL, headers=auth_headers, json={"preset_key": "faq"})
        t = resp.json()["data"]
        for i in range(30):
            await _item(
                client, auth_headers, t["id"], title=f"질문 {i}", summary=f"답 {i}"
            )
        sid = await _block(contents_on["id"], "faq", "CONTENT_BLOCK", "faq-search")
        resp = await _put(
            client,
            auth_headers,
            sid,
            {
                "mode": "content",
                "source": {"kind": "content_type", "id": t["id"]},
                "sort": "order",
                "limit": 60,
                "mapping": {"question": "title", "answer": "summary"},
            },
        )
        assert resp.status_code == 200, resp.text
        public = (await _public(contents_on["id"]))[sid]
        faqs = json.loads(_setting(public, "faqs") or "[]")
        assert len(faqs) == 30
        assert faqs[0] == {"category": "", "question": "질문 0", "answer": "답 0"}

    async def test_treatment_link_slot(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["luma"])
        resp = await client.post(
            _URL, headers=auth_headers, json={"preset_key": "service"}
        )
        t = resp.json()["data"]
        await _item(
            client,
            auth_headers,
            t["id"],
            title="임플란트",
            summary="맞춤 식립",
            data={"link": "https://example.com/implant"},
        )
        sid = await _block(contents_on["id"], "home", "CONTENT_BLOCK", "treatments")
        resp = await _put(
            client,
            auth_headers,
            sid,
            {
                "mode": "content",
                "source": {"kind": "content_type", "id": t["id"]},
                "sort": "order",
                "limit": 8,
                "mapping": {"name": "title", "desc": "summary", "url": "field:link"},
            },
        )
        assert resp.status_code == 200, resp.text
        public = (await _public(contents_on["id"]))[sid]
        cards = json.loads(_setting(public, "treatments") or "[]")
        assert cards[0]["url"] == "https://example.com/implant"
        assert cards[0]["name"] == "임플란트"
