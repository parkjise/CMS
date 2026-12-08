"""AI 분류 제안 (T-281, 콘텐츠 관리 기획서 CM-05 · 계획서 V3-17)."""

# ruff: noqa: F811 (픽스처 인자)

import json
import uuid

import pytest
from httpx import AsyncClient

from app.services import ai as ai_service
from app.services import ai_content_category as category_ai
from app.services import feature as feature_service
from tests.test_content_history import ITEMS, _body, _item, _type, _versions
from tests.test_content_types import _sql, contents_on  # noqa: F401 (픽스처)

CATEGORY = "/api/v1/ai/assist/content_category"
CLASSIFY = "/api/v1/ai/assist/content_classify"
CATEGORIES = "/api/v1/contents/types/{}/categories"
APPLY = "/api/v1/contents/types/{}/categories/apply"


@pytest.fixture
async def ai_on(contents_on: dict):
    await _sql(
        "INSERT INTO tenant_features (id, tenant_id, feature_id, is_enabled,"
        " enabled_at, created_at, updated_at) SELECT gen_random_uuid(), :t, id,"
        " true, now(), now(), now() FROM features WHERE key = 'AI_SITE_ASSIST'"
        " ON CONFLICT ON CONSTRAINT uq_tenant_features_pair DO NOTHING",
        {"t": contents_on["id"]},
    )
    await feature_service.invalidate_cache(contents_on["id"])
    yield contents_on
    await _sql(
        "DELETE FROM ai_usage_log WHERE tenant_id = :t", {"t": contents_on["id"]}
    )


async def _category(
    client: AsyncClient, headers: dict, type_id: str, name: str, parent: str | None
) -> str:
    resp = await client.post(
        CATEGORIES.format(type_id),
        headers=headers,
        json={"name": name, "parent_id": parent},
    )
    assert resp.status_code == 201, resp.text
    return resp.json()["data"]["id"]


async def _tree(client: AsyncClient, headers: dict, type_id: str) -> dict:
    """서비스(맨 위) › IT, 회사소개(맨 위)."""
    service = await _category(client, headers, type_id, "서비스", None)
    it = await _category(client, headers, type_id, "IT", service)
    about = await _category(client, headers, type_id, "회사소개", None)
    return {"서비스": service, "IT": it, "회사소개": about}


def _fake(monkeypatch, answer: dict, seen: list[str]) -> None:
    async def fake_call(messages):
        seen.append("\n".join(str(m.content) for m in messages))
        return json.dumps(answer, ensure_ascii=False), 30

    monkeypatch.setattr(ai_service, "_call_model", fake_call)


def _catalog() -> category_ai.CategoryCatalog:
    top, child, other = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    catalog = category_ai.CategoryCatalog()
    for known in (
        category_ai.KnownCategory(top, "서비스", "서비스", None),
        category_ai.KnownCategory(child, "IT 서비스", "서비스 › IT 서비스", top),
        category_ai.KnownCategory(other, "회사소개", "회사소개", None),
    ):
        key = category_ai.taxonomy.same_name(known.name)
        catalog.by_name[key] = known
        catalog.by_id[known.id] = known
        if known.parent_id is None:
            catalog.tops[key] = known
    return catalog


class TestMatching:
    def test_existing_by_path_or_name_and_new_under_a_top(self):
        catalog = _catalog()
        child = catalog.by_name["it서비스"]
        by_path = category_ai.match(catalog, "서비스 > it서비스", "IT 라서")
        assert by_path and by_path.category_id == child.id and by_path.existing
        assert by_path.path == "서비스 › IT 서비스" and by_path.reason == "IT 라서"

        new = category_ai.match(catalog, "서비스 › 컨설팅", None)
        assert new and not new.existing and new.category_id is None
        assert (new.name, new.path) == ("컨설팅", "서비스 › 컨설팅")
        assert new.parent_id == catalog.by_name["서비스"].id

        # 상위가 하위 카테고리 · 없는 이름이면 맨 위에
        orphan = category_ai.match(catalog, "없는 곳 › 이벤트", None)
        assert orphan and orphan.parent_id is None and orphan.path == "이벤트"

        assert category_ai.match(catalog, "전체", None) is None
        assert category_ai.match(catalog, "가" * 31, None) is None
        assert category_ai.match(catalog, " ", None) is None
        catalog.can_create = False
        assert category_ai.match(catalog, "이벤트", None) is None
        assert category_ai.match(catalog, "회사소개", None) is not None

    def test_category_result_dedupes_marks_current_and_cuts(self):
        catalog = _catalog()
        catalog.current = catalog.by_name["회사소개"].id
        result = category_ai.category_result(
            {
                "choices": [
                    {"category": "회사소개", "reason": "소개 글"},
                    "회사 소개",
                    {"category": "서비스 › 컨설팅"},
                    "IT 서비스",
                    "서비스",
                ]
            },
            catalog,
        )
        assert [(c.path, c.existing, c.current) for c in result.choices] == [
            ("회사소개", True, True),
            ("서비스 › 컨설팅", False, False),
            ("서비스 › IT 서비스", True, False),
        ]
        with pytest.raises(ValueError):
            category_ai.category_result({"choices": ["전체"]}, catalog)
        with pytest.raises(ValueError):
            category_ai.category_result({"choices": "회사소개"}, catalog)

    def test_classify_result_skips_unchanged_and_unifies_new_names(self):
        catalog = _catalog()
        about = catalog.by_name["회사소개"].id
        catalog.items = [
            category_ai.ClassifyItem(uuid.uuid4(), "인사말", about),
            category_ai.ClassifyItem(uuid.uuid4(), "가을 행사", None),
            category_ai.ClassifyItem(uuid.uuid4(), "봄 행사", None),
            category_ai.ClassifyItem(uuid.uuid4(), "보안 점검", None),
        ]
        result = category_ai.classify_result(
            {
                "assignments": [
                    {"no": 1, "category": "회사소개"},
                    {"no": 2, "category": "서비스 › 이벤트", "reason": "행사"},
                    {"no": 3, "category": "이 벤트"},
                    {"no": 3, "category": "서비스"},
                    {"no": "4", "category": "IT 서비스"},
                    {"no": 9, "category": "서비스"},
                    {"no": "x"},
                    "회사소개",
                ]
            },
            catalog,
        )
        assert result.asked == 4 and result.unchanged == 1
        got = [
            (a.title, a.suggestion.path, a.suggestion.existing)
            for a in result.assignments
        ]
        assert got == [
            ("가을 행사", "서비스 › 이벤트", False),
            ("봄 행사", "서비스 › 이벤트", False),
            ("보안 점검", "서비스 › IT 서비스", True),
        ]
        # 같은 새 이름은 처음 표기 · 위치로, 까닭은 그 줄 것
        assert result.assignments[1].suggestion.name == "이벤트"
        assert result.assignments[1].suggestion.reason == ""
        with pytest.raises(ValueError):
            category_ai.classify_result({"assignments": {}}, catalog)

    def test_new_names_stop_at_five(self):
        catalog = _catalog()
        catalog.items = [
            category_ai.ClassifyItem(uuid.uuid4(), f"글 {n}", None) for n in range(7)
        ]
        result = category_ai.classify_result(
            {"assignments": [{"no": n + 1, "category": f"새{n}"} for n in range(7)]},
            catalog,
        )
        assert len(result.assignments) == category_ai.NEW_CATEGORIES_MAX

    def test_body_text_reads_nodes(self):
        assert category_ai.body_text(_body("잇몸  관리"), 10) == "잇몸 관리"
        assert category_ai.body_text(None, 10) == ""


class TestCategoryAssist:
    async def test_needs_ai_switch(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        t = await _type(client, auth_headers)
        resp = await client.post(
            CATEGORY,
            headers=auth_headers,
            json={"content_type_id": t["id"], "title": "x"},
        )
        assert resp.status_code == 403

    async def test_picks_from_type_categories(
        self, client: AsyncClient, auth_headers: dict, ai_on: dict, monkeypatch
    ):
        t = await _type(client, auth_headers)
        ids = await _tree(client, auth_headers, t["id"])
        seen: list[str] = []
        _fake(
            monkeypatch,
            {
                "choices": [
                    {"category": "서비스 › IT", "reason": "IT 서비스 소개"},
                    {"category": "서비스 › 컨설팅", "reason": "상담"},
                    {"category": "회사소개"},
                    {"category": "IT"},
                ]
            },
            seen,
        )
        no_title = await client.post(
            CATEGORY, headers=auth_headers, json={"content_type_id": t["id"]}
        )
        assert no_title.json()["error"]["field"] == "title"

        resp = await client.post(
            CATEGORY,
            headers=auth_headers,
            json={
                "content_type_id": t["id"],
                "title": "클라우드 이전 지원",
                "summary": "서버를 클라우드로 옮겨요",
                "category_id": ids["회사소개"],
            },
        )
        assert resp.status_code == 200, resp.text
        choices = resp.json()["data"]["result"]["choices"]
        assert [(c["path"], c["existing"], c["current"]) for c in choices] == [
            ("서비스 › IT", True, False),
            ("서비스 › 컨설팅", False, False),
            ("회사소개", True, True),
        ]
        assert choices[0]["category_id"] == ids["IT"]
        assert choices[1]["parent_id"] == ids["서비스"]
        assert choices[1]["category_id"] is None
        assert resp.json()["data"]["usage"]["used"] == 1
        prompt = seen[0]
        assert '"카테고리 목록": ["서비스", "서비스 › IT", "회사소개"]' in prompt
        assert '"지금 카테고리": "회사소개"' in prompt
        assert "서버를 클라우드로" in prompt
        assert ids["IT"] not in prompt  # id 는 모델에 보내지 않는다


class TestClassifyAssist:
    async def test_uncategorized_items_by_default(
        self, client: AsyncClient, auth_headers: dict, ai_on: dict, monkeypatch
    ):
        t = await _type(client, auth_headers)
        ids = await _tree(client, auth_headers, t["id"])
        await _item(
            client, auth_headers, t["id"], title="인사말", category_id=ids["회사소개"]
        )
        old = await _item(client, auth_headers, t["id"], title="망 구축")
        new = await _item(
            client, auth_headers, t["id"], title="가을 행사", body=_body("10월 할인")
        )
        seen: list[str] = []
        _fake(
            monkeypatch,
            {
                "assignments": [
                    {"no": 1, "category": "이벤트", "reason": "행사"},
                    {"no": 2, "category": "IT"},
                    {"no": 3, "category": "회사소개"},
                ]
            },
            seen,
        )
        resp = await client.post(
            CLASSIFY, headers=auth_headers, json={"content_type_id": t["id"]}
        )
        assert resp.status_code == 200, resp.text
        result = resp.json()["data"]["result"]
        assert result["asked"] == 2 and result["unchanged"] == 0
        # 최근에 고친 것부터 — 1번이 가을 행사
        assert [
            (a["item_id"], a["suggestion"]["path"], a["suggestion"]["existing"])
            for a in result["assignments"]
        ] == [(new["id"], "이벤트", False), (old["id"], "서비스 › IT", True)]
        assert "인사말" not in seen[0]
        assert "10월 할인" in seen[0]

    async def test_chosen_items_and_errors(
        self, client: AsyncClient, auth_headers: dict, ai_on: dict, monkeypatch
    ):
        t = await _type(client, auth_headers)
        ids = await _tree(client, auth_headers, t["id"])
        about = await _item(
            client, auth_headers, t["id"], title="인사말", category_id=ids["회사소개"]
        )
        # 카테고리 없는 콘텐츠가 없으면 골라 달라고
        none_left = await client.post(
            CLASSIFY, headers=auth_headers, json={"content_type_id": t["id"]}
        )
        assert none_left.status_code == 400
        assert none_left.json()["error"]["field"] == "item_ids"
        other = await _type(client, auth_headers, key="other")
        stranger = await _item(client, auth_headers, other["id"], title="다른 유형")
        missing = await client.post(
            CLASSIFY,
            headers=auth_headers,
            json={"content_type_id": t["id"], "item_ids": [stranger["id"]]},
        )
        assert missing.status_code == 404

        seen: list[str] = []
        _fake(monkeypatch, {"assignments": [{"no": 1, "category": "회사소개"}]}, seen)
        resp = await client.post(
            CLASSIFY,
            headers=auth_headers,
            json={"content_type_id": t["id"], "item_ids": [about["id"]]},
        )
        assert resp.status_code == 200, resp.text
        result = resp.json()["data"]["result"]
        assert result == {"assignments": [], "asked": 1, "unchanged": 1}
        assert '"지금 카테고리": "회사소개"' in seen[0]


class TestApply:
    async def test_creates_once_and_assigns_with_versions(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        t = await _type(client, auth_headers)
        ids = await _tree(client, auth_headers, t["id"])
        a = await _item(client, auth_headers, t["id"], title="가을 행사")
        b = await _item(client, auth_headers, t["id"], title="봄 행사")
        c = await _item(client, auth_headers, t["id"], title="망 구축")
        other = await _type(client, auth_headers, key="other")
        stranger = await _item(client, auth_headers, other["id"], title="다른 유형")
        resp = await client.post(
            APPLY.format(t["id"]),
            headers=auth_headers,
            json={
                "assignments": [
                    {
                        "item_id": a["id"],
                        "new_name": "이벤트",
                        "parent_id": ids["서비스"],
                    },
                    {"item_id": b["id"], "new_name": "이 벤트"},
                    {"item_id": c["id"], "category_id": ids["IT"]},
                    {"item_id": stranger["id"], "category_id": ids["IT"]},
                ]
            },
        )
        assert resp.status_code == 200, resp.text
        data = resp.json()["data"]
        assert data == {
            "changed": 3,
            "created": ["이벤트"],
            "skipped": [stranger["id"]],
        }

        tree = (
            await client.get(CATEGORIES.format(t["id"]), headers=auth_headers)
        ).json()["data"]
        service = next(n for n in tree if n["name"] == "서비스")
        event = next(n for n in service["children"] if n["name"] == "이벤트")
        assert event["item_count"] == 2
        got = (await client.get(f"{ITEMS}/{c['id']}", headers=auth_headers)).json()
        assert got["data"]["category_id"] == ids["IT"]
        history = await _versions(client, auth_headers, a["id"])
        assert len(history["versions"]) == 2

        # 같은 값으로 다시 — 바뀐 것 없음
        again = await client.post(
            APPLY.format(t["id"]),
            headers=auth_headers,
            json={"assignments": [{"item_id": c["id"], "category_id": ids["IT"]}]},
        )
        assert again.json()["data"] == {"changed": 0, "created": [], "skipped": []}

    async def test_all_or_nothing_and_input_rules(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        t = await _type(client, auth_headers)
        ids = await _tree(client, auth_headers, t["id"])
        item = await _item(client, auth_headers, t["id"], title="가을 행사")
        other = await _type(client, auth_headers, key="other")
        foreign = await _category(client, auth_headers, other["id"], "남의 것", None)
        bad = await client.post(
            APPLY.format(t["id"]),
            headers=auth_headers,
            json={
                "assignments": [
                    {"item_id": item["id"], "new_name": "이벤트"},
                    {"item_id": item["id"], "category_id": foreign},
                ]
            },
        )
        assert bad.status_code == 400
        tree = (
            await client.get(CATEGORIES.format(t["id"]), headers=auth_headers)
        ).json()["data"]
        assert [n["name"] for n in tree] == ["서비스", "회사소개"]

        both = await client.post(
            APPLY.format(t["id"]),
            headers=auth_headers,
            json={
                "assignments": [
                    {"item_id": item["id"], "category_id": ids["IT"], "new_name": "x"}
                ]
            },
        )
        assert both.status_code == 400
        deep = await client.post(
            APPLY.format(t["id"]),
            headers=auth_headers,
            json={
                "assignments": [
                    {"item_id": item["id"], "new_name": "셋째", "parent_id": ids["IT"]}
                ]
            },
        )
        assert deep.status_code == 400
        unknown_type = await client.post(
            APPLY.format(uuid.uuid4()),
            headers=auth_headers,
            json={"assignments": [{"item_id": item["id"], "category_id": ids["IT"]}]},
        )
        assert unknown_type.status_code == 404
