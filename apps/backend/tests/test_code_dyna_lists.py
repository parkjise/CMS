"""T-348 다이나 인증 · 실적 레퍼런스 · 영상 · 사업장 콘텐츠 연결.

- 인증 아이콘은 데이터에 없다 — 직접 입력해 둔 같은 이름(없으면 같은 순서) 아이콘
- 실적 레퍼런스는 글자 목록, 분야 비중 칸은 직접 입력 그대로
- 영상은 동영상 칸(새 자리 종류)에서 유튜브 영상 번호, 다른 주소는 뺀다
- 사업장은 주소 · 전화 · 교통 · 주차 자리를 화면 줄로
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


class TestShape:
    def test_badges_keep_icons_by_title_then_order(self):
        current = {
            "badges": json.dumps(
                [
                    {"icon_class": "ri-car-line", "title": "IATF"},
                    {"icon_class": "ri-leaf-line", "title": "옛 인증"},
                ]
            )
        }
        items = [
            {"title": "새 인증", "tag": "환경", "text": "", "issuer": "BSI"},
            {"title": "IATF", "tag": "", "text": "자동차", "issuer": ""},
            {"title": "세 번째", "tag": "", "text": "", "issuer": ""},
            {"title": " ", "tag": "빈 이름"},
        ]
        badges = json.loads(data_binding.badge_shape(items, current)["badges"])
        assert badges == [
            # 같은 이름이 없으면 같은 순서(첫 번째) 아이콘
            {"icon_class": "ri-car-line", "title": "새 인증", "tag": "환경",
             "issuer": "BSI"},
            {"icon_class": "ri-car-line", "title": "IATF", "text": "자동차"},
            {"icon_class": data_binding.BADGE_ICON, "title": "세 번째"},
        ]  # fmt: skip

    def test_references_are_plain_texts(self):
        shaped = data_binding.reference_shape(
            [{"title": "A사 공급"}, {"title": ""}, {"title": " B사 계약 "}], {}
        )
        assert json.loads(shaped["references"]) == ["A사 공급", "B사 계약"]

    def test_video_ids_from_youtube_urls_only(self):
        assert data_binding.youtube_id("https://youtu.be/abcDEF123_-") == "abcDEF123_-"
        assert (
            data_binding.youtube_id("https://www.youtube.com/watch?t=3&v=XyZ123abc")
            == "XyZ123abc"
        )
        assert data_binding.youtube_id("https://youtube.com/shorts/Qw12345") == (
            "Qw12345"
        )
        assert data_binding.youtube_id("https://vimeo.com/123456") == ""
        videos = json.loads(
            data_binding.video_shape(
                [
                    {"video_url": "https://youtu.be/abc12345", "title": "브랜드",
                     "duration": "2:48"},
                    {"video_url": "https://vimeo.com/123456", "title": "비메오"},
                    {"video_url": "https://youtu.be/def67890", "title": ""},
                ],
                {},
            )["videos"]
        )  # fmt: skip
        assert videos == [
            {"video_id": "abc12345", "title": "브랜드", "duration": "2:48"}
        ]

    def test_location_lines_in_screen_order(self):
        sites = json.loads(
            data_binding.location_shape(
                [
                    {"title": "본사", "tag": "HQ", "address": "서울 강남구",
                     "phone": "02-000-0000", "parking": "2시간 무료",
                     "kakao_url": "https://map.kakao.com/x"},
                    {"title": "", "address": "이름 없음"},
                ],
                {},
            )["sites"]
        )  # fmt: skip
        assert sites == [
            {
                "title": "본사",
                "tag": "HQ",
                "kakao_url": "https://map.kakao.com/x",
                "lines": [
                    {"label": "주소", "value": "서울 강남구"},
                    {"label": "대표전화", "value": "02-000-0000"},
                    {"label": "주차 안내", "value": "2시간 무료"},
                ],
            }
        ]


async def _custom_type(
    client: AsyncClient, headers: dict, key: str, fields: list[dict]
) -> dict:
    resp = await client.post(_URL, headers=headers, json={"name": key, "type_key": key})
    assert resp.status_code == 201, resp.text
    t = resp.json()["data"]
    resp = await client.put(
        f"{_URL}/{t['id']}/fields", headers=headers, json={"fields": fields}
    )
    assert resp.status_code == 200, resp.text
    return t


def _source(type_id: str, mapping: dict, limit: int = 6) -> dict:
    return {
        "mode": "content",
        "source": {"kind": "content_type", "id": type_id},
        "sort": "order",
        "limit": limit,
        "mapping": mapping,
    }


class TestConnect:
    async def test_badges_fill_and_lock(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["hospital"])
        t = await _custom_type(
            client,
            auth_headers,
            "cert",
            [{"label": "발급처", "field_key": "issuer", "field_type": "TEXT"}],
        )
        await _item(
            client,
            auth_headers,
            t["id"],
            title="ISO 9001:2015",
            summary="품질경영 인증",
            data={"issuer": "BSI"},
        )
        sid = await _block(
            contents_on["id"], "business-cert", "CONTENT_BLOCK", "corp-badges"
        )
        view = await client.get(f"{SECTIONS}/{sid}/data-source", headers=auth_headers)
        source = next(s for s in view.json()["data"]["sources"] if s["id"] == t["id"])
        assert source["suggested_mapping"]["title"] == "title"
        assert source["suggested_mapping"]["issuer"] == "field:issuer"
        mapping = {"title": "title", "text": "summary", "issuer": "field:issuer"}
        resp = await _put(client, auth_headers, sid, _source(t["id"], mapping))
        assert resp.status_code == 200, resp.text
        public = (await _public(contents_on["id"]))[sid]
        badges = json.loads(_setting(public, "badges") or "[]")
        assert badges == [
            # 샘플에 같은 이름 배지가 있어 그 아이콘을 이어 쓴다
            {"icon_class": "ri-award-line", "title": "ISO 9001:2015",
             "text": "품질경영 인증", "issuer": "BSI"},
        ]  # fmt: skip
        assert public.bound_keys == ["badges"]

    async def test_references_only_lock_references(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["hospital"])
        t = await _custom_type(client, auth_headers, "refs", [])
        for title in ("A사 공급", "B사 계약"):
            await _item(client, auth_headers, t["id"], title=title)
        sid = await _block(contents_on["id"], "portfolio", "CONTENT_BLOCK", "corp-mix")
        resp = await _put(
            client, auth_headers, sid, _source(t["id"], {"title": "title"})
        )
        assert resp.status_code == 200, resp.text
        public = (await _public(contents_on["id"]))[sid]
        assert json.loads(_setting(public, "references") or "[]") == [
            "A사 공급",
            "B사 계약",
        ]
        assert public.bound_keys == ["references"]
        # 분야 비중은 직접 입력 그대로
        assert json.loads(_setting(public, "items") or "[]")

    async def test_videos_from_video_field(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["hospital"])
        t = await _custom_type(
            client,
            auth_headers,
            "films",
            [
                {"label": "영상", "field_key": "video", "field_type": "VIDEO"},
                {"label": "길이", "field_key": "length", "field_type": "TEXT"},
            ],
        )
        await _item(
            client,
            auth_headers,
            t["id"],
            title="브랜드 필름",
            data={"video": "https://youtu.be/abc12345", "length": "2:48"},
        )
        await _item(
            client,
            auth_headers,
            t["id"],
            title="비메오",
            data={"video": "https://vimeo.com/123456"},
        )
        sid = await _block(contents_on["id"], "home", "VIDEO_PLAYLIST", None)
        view = await client.get(f"{SECTIONS}/{sid}/data-source", headers=auth_headers)
        data = view.json()["data"]
        kinds = {s["key"]: s["kind"] for s in data["widget"]["slots"]}
        assert kinds["video_url"] == data_binding.KIND_VIDEO
        source = next(s for s in data["sources"] if s["id"] == t["id"])
        field = next(f for f in source["fields"] if f["key"] == "field:video")
        assert field["kind"] == data_binding.KIND_VIDEO
        # 동영상 칸은 영상 자리에만
        wrong = await _put(
            client,
            auth_headers,
            sid,
            _source(t["id"], {"video_url": "field:video", "title": "field:video"}),
        )
        assert wrong.status_code == 400
        mapping = {
            "video_url": "field:video",
            "title": "title",
            "duration": "field:length",
        }
        resp = await _put(client, auth_headers, sid, _source(t["id"], mapping))
        assert resp.status_code == 200, resp.text
        public = (await _public(contents_on["id"]))[sid]
        assert json.loads(_setting(public, "videos") or "[]") == [
            {"video_id": "abc12345", "title": "브랜드 필름", "duration": "2:48"}
        ]
        assert public.bound_keys == ["videos"]

    async def test_locations_lines(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["hospital"])
        t = await _custom_type(
            client,
            auth_headers,
            "sites",
            [
                {"label": "주소", "field_key": "address", "field_type": "TEXT"},
                {"label": "대표전화", "field_key": "phone", "field_type": "PHONE"},
            ],
        )
        await _item(
            client,
            auth_headers,
            t["id"],
            title="인천 공장",
            data={"address": "인천 연수구", "phone": "032-000-0000"},
        )
        sid = await _block(
            contents_on["id"], "about-location", "CONTENT_BLOCK", "corp-location"
        )
        view = await client.get(f"{SECTIONS}/{sid}/data-source", headers=auth_headers)
        source = next(s for s in view.json()["data"]["sources"] if s["id"] == t["id"])
        assert source["suggested_mapping"]["address"] == "field:address"
        assert source["suggested_mapping"]["phone"] == "field:phone"
        resp = await _put(
            client,
            auth_headers,
            sid,
            _source(
                t["id"],
                {"title": "title", "address": "field:address", "phone": "field:phone"},
            ),
        )
        assert resp.status_code == 200, resp.text
        public = (await _public(contents_on["id"]))[sid]
        assert json.loads(_setting(public, "sites") or "[]") == [
            {
                "title": "인천 공장",
                "lines": [
                    {"label": "주소", "value": "인천 연수구"},
                    {"label": "대표전화", "value": "032-000-0000"},
                ],
            }
        ]
        # 지도 주소는 직접 입력 그대로
        assert public.bound_keys == ["sites"]
