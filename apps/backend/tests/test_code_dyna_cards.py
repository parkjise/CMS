"""T-353 다이나 사진 카드 · 채용 연결 보강.

- 제품 사양 · 프로젝트 사례는 줄마다 '이름: 값' → 목록, 상태 · 버튼 글자 · 두 번째 링크
- 뉴스는 게시판 글 게시일 · 출처까지 (게시판 연결)
- 채용 꼬리표는 쉼표로 나눈 목록, 버튼 글자
- 빈 칸은 빼서 화면이 그 칸을 숨긴다
"""

# ruff: noqa: F811 (픽스처 인자)

import json

from httpx import AsyncClient

from app.services import data_binding
from tests.test_code_data_binding import (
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

BOARDS = "/api/v1/boards"


class TestShape:
    def test_label_pairs(self):
        assert data_binding.label_pairs(
            "작동 전압: DC 9V ~ 16V\n\n응답 속도：≤ 0.25 sec\n쌍점 없는 줄"
        ) == [
            {"label": "작동 전압", "value": "DC 9V ~ 16V"},
            {"label": "응답 속도", "value": "≤ 0.25 sec"},
            {"label": "", "value": "쌍점 없는 줄"},
        ]

    def test_cards_drop_empty_and_parse_pairs(self):
        cards = json.loads(
            data_binding.card_shape(
                [
                    {"title": "밸브", "specs": "압력: 4.5 MPa", "story": "", "tag": ""},
                    {"title": "", "description": "제목 없음"},
                ],
                {},
            )["cards"]
        )
        assert cards == [
            {"title": "밸브", "specs": [{"label": "압력", "value": "4.5 MPa"}]}
        ]

    def test_jobs_tags(self):
        jobs = json.loads(
            data_binding.job_shape(
                [{"title": "엔지니어", "tags": "R&D, 경력 3년 이상 ,", "text": ""}],
                {},
            )["jobs"]
        )
        assert jobs == [{"title": "엔지니어", "tags": ["R&D", "경력 3년 이상"]}]


async def _cards_type(client: AsyncClient, headers: dict) -> dict:
    resp = await client.post(
        _URL, headers=headers, json={"name": "제품", "type_key": "product"}
    )
    assert resp.status_code == 201, resp.text
    t = resp.json()["data"]
    resp = await client.put(
        f"{_URL}/{t['id']}/fields",
        headers=headers,
        json={
            "fields": [
                {"label": "사양", "field_key": "specs", "field_type": "TEXTAREA"},
                {"label": "상태", "field_key": "stage", "field_type": "TEXT"},
            ]
        },
    )
    assert resp.status_code == 200, resp.text
    return t


class TestConnect:
    async def test_product_specs_and_project_status(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["hospital"])
        t = await _cards_type(client, auth_headers)
        await _item(
            client,
            auth_headers,
            t["id"],
            title="ITV-400",
            summary="4채널 통합 밸브",
            data={"specs": "작동 전압: DC 9V\n응답 속도: 0.25 sec", "stage": "양산"},
        )
        sid = await _block(
            contents_on["id"], "business-products", "CONTENT_BLOCK", "corp-cards"
        )
        resp = await _put(
            client,
            auth_headers,
            sid,
            {
                "mode": "content",
                "source": {"kind": "content_type", "id": t["id"]},
                "sort": "order",
                "limit": 6,
                "mapping": {
                    "title": "title",
                    "description": "summary",
                    "specs": "field:specs",
                    "status": "field:stage",
                },
            },
        )
        assert resp.status_code == 200, resp.text
        public = (await _public(contents_on["id"]))[sid]
        cards = json.loads(_setting(public, "cards") or "[]")
        assert cards == [
            {
                "title": "ITV-400",
                "description": "4채널 통합 밸브",
                "status": "양산",
                "specs": [
                    {"label": "작동 전압", "value": "DC 9V"},
                    {"label": "응답 속도", "value": "0.25 sec"},
                ],
            }
        ]
        assert public.bound_keys == ["cards"]

    async def test_news_from_board_with_date(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["hospital"])
        board = (
            await client.post(
                BOARDS, json={"name": "뉴스", "slug": "press"}, headers=auth_headers
            )
        ).json()["data"]
        post = await client.post(
            f"{BOARDS}/{board['id']}/posts",
            json={
                "title": "제2공장 준공",
                "body": [{"type": "p", "text": "송도 2공장을 완공했습니다"}],
                "status": "PUBLISHED",
            },
            headers=auth_headers,
        )
        assert post.status_code == 201, post.text
        sid = await _block(contents_on["id"], "news", "CONTENT_BLOCK", "corp-cards")
        resp = await _put(
            client,
            auth_headers,
            sid,
            {
                "mode": "content",
                "source": {"kind": "board", "id": board["id"]},
                "sort": "latest",
                "limit": 6,
                "mapping": {
                    "title": "title",
                    "description": "summary",
                    "meta_left": "published_at",
                    "link_url": "url",
                },
            },
        )
        assert resp.status_code == 200, resp.text
        public = (await _public(contents_on["id"]))[sid]
        card = json.loads(_setting(public, "cards") or "[]")[0]
        assert card["title"] == "제2공장 준공"
        assert len(card["meta_left"]) == 10  # 2026-12-18
        assert card["link_url"].startswith("post:press:")

    async def test_jobs_tags_and_button(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, templates
    ):
        await _apply(client, auth_headers, templates["hospital"])
        resp = await client.post(
            _URL, headers=auth_headers, json={"name": "채용", "type_key": "jobs"}
        )
        t = resp.json()["data"]
        await client.put(
            f"{_URL}/{t['id']}/fields",
            headers=auth_headers,
            json={
                "fields": [
                    {"label": "꼬리표", "field_key": "labels", "field_type": "TEXT"}
                ]
            },
        )
        await _item(
            client,
            auth_headers,
            t["id"],
            title="설계 엔지니어",
            data={"labels": "R&D 연구소, 경력 3년 이상"},
        )
        sid = await _block(contents_on["id"], "recruit", "CONTENT_BLOCK", "corp-jobs")
        resp = await _put(
            client,
            auth_headers,
            sid,
            {
                "mode": "content",
                "source": {"kind": "content_type", "id": t["id"]},
                "sort": "order",
                "limit": 6,
                "mapping": {"title": "title", "tags": "field:labels"},
            },
        )
        assert resp.status_code == 200, resp.text
        public = (await _public(contents_on["id"]))[sid]
        assert json.loads(_setting(public, "jobs") or "[]") == [
            {"title": "설계 엔지니어", "tags": ["R&D 연구소", "경력 3년 이상"]}
        ]
