"""AI 로 처음 만들기 · 초안 만들기 (스튜디오 기획 14.1 ② · 14.2, T-395a)"""

import json
import uuid

import pytest
from sqlalchemy import select

from app.core.redis import get_redis
from app.models.template import Template
from app.services import ai as ai_service
from app.services import ai_start, ai_start_build
from app.services import feature as feature_service
from tests.publish_helper import publish_all
from tests.test_ai_assist import _enable, _fill_usage
from tests.test_code_layout import _sql
from tests.test_template_carry import A_SAMPLE, B_SAMPLE
from tests.test_templates_code import _cleanup, _insert_template
from tests.test_tenant_viewer import viewer_headers  # noqa: F401 (픽스처)

URL = "/api/v1/ai/start/build"
BRIEF = {"industry": "RESTAURANT", "description": "성수동 이탈리안 식당이에요."}

# A 에 리뷰 블록을 하나 더 — 확인 필요 표시 시험
A_PLUS = json.loads(json.dumps(A_SAMPLE))
A_PLUS["pages"]["home"].append(
    {
        "section_type": "CONTENT_BLOCK",
        "label": "손님 후기",
        "settings": {
            "layout": "a-review",
            "title": "손님 이야기",
            "phone": "02-000-0000",
        },
    }
)
# 목록 안에 가격이 있는 메뉴 블록 (home:4) — 칸 이름엔 사실이 없어도 확인 필요 (T-397)
A_PLUS["pages"]["home"].append(
    {
        "section_type": "CONTENT_BLOCK",
        "label": "대표 메뉴",
        "settings": {
            "layout": "a-menu",
            "title": "오늘의 메뉴",
            "dishes": [{"name": "예시 파스타", "price": "24,000"}],
        },
    }
)


class _Model:
    def __init__(self, monkeypatch, answer: str | Exception) -> None:
        self.calls = 0
        self.messages: list = []
        self.answer = answer
        monkeypatch.setattr(ai_service, "_call_model", self)

    async def __call__(self, messages, **_options):
        self.calls += 1
        self.messages = messages
        if isinstance(self.answer, Exception):
            raise self.answer
        return self.answer, 77


@pytest.fixture
async def templates(test_tenant: dict, client, auth_headers, monkeypatch):
    a = await _insert_template(
        code=f"TPL_A_{uuid.uuid4().hex[:6].upper()}", renderer="code", sample=A_PLUS
    )
    b = await _insert_template(
        code=f"TPL_B_{uuid.uuid4().hex[:6].upper()}", renderer="code", sample=B_SAMPLE
    )
    rows = await _sql(
        "SELECT id, code FROM templates WHERE id IN (:a, :b)", {"a": a, "b": b}
    )
    codes = {str(r["id"]): r["code"] for r in rows}
    samples = {codes[a]: A_PLUS, codes[b]: B_SAMPLE}

    def fake_sample(code: str) -> dict:
        return samples.get(code, {})

    def fake_pages(code: str) -> list[dict]:
        return [{"key": k, "title": k} for k in fake_sample(code).get("pages", {})]

    async def fake_candidates(db, _tenant_id):
        found = await db.execute(select(Template).where(Template.id.in_([a, b])))
        return list(found.scalars())

    monkeypatch.setattr(ai_start, "load_sample", fake_sample)
    monkeypatch.setattr(ai_start, "template_pages", fake_pages)
    monkeypatch.setattr(ai_start_build, "load_sample", fake_sample)
    monkeypatch.setattr(ai_start, "candidates", fake_candidates)

    await _sql(
        "UPDATE tenants SET plan_type = 'STANDARD' WHERE id = :t",
        {"t": test_tenant["id"]},
    )
    await _enable(test_tenant["id"], "AI_COPY_SUGGEST")
    await feature_service.invalidate_cache(test_tenant["id"])
    # 지금 템플릿 = A (템플릿 화면에서 바꾼 것처럼)
    await publish_all(client, auth_headers)
    resp = await client.post(
        "/api/v1/templates/apply", json={"template_id": a}, headers=auth_headers
    )
    assert resp.status_code == 200, resp.text
    yield {"a": a, "b": b, "a_code": codes[a], "b_code": codes[b]}
    for table in ("ai_usage_log", "tenant_features"):
        await _sql(
            f"DELETE FROM {table} WHERE tenant_id = :t", {"t": test_tenant["id"]}
        )
    await feature_service.invalidate_cache(test_tenant["id"])
    await _cleanup(test_tenant["id"], [a, b])


def _body(template_id: str, **extra) -> dict:
    return {
        "request_id": str(uuid.uuid4()),
        "brief": BRIEF,
        "answers": [{"id": "q1", "question": "대표 메뉴", "answer": "트러플 파스타"}],
        "template_id": template_id,
        "pages": [
            {"key": "home", "refs": ["home:1", "home:0", "home:3"]},
            {"key": "story", "refs": ["story:0"]},
        ],
        **extra,
    }


async def _home(tenant_id: str) -> list[dict]:
    rows = await _sql(
        "SELECT s.id, s.section_type, s.label, s.display_order, s.style"
        " FROM sections s WHERE s.tenant_id = :t AND s.page_key = 'home'"
        " AND s.deleted_at IS NULL ORDER BY s.display_order",
        {"t": tenant_id},
    )
    out = []
    for r in rows:
        settings = await _sql(
            "SELECT field_key, field_value, is_sample FROM section_settings"
            " WHERE section_id = :s",
            {"s": r["id"]},
        )
        out.append(
            {
                **dict(r),
                "settings": {s["field_key"]: s["field_value"] for s in settings},
                "sample": {s["field_key"]: s["is_sample"] for s in settings},
            }
        )
    return out


async def _publications(tenant_id: str) -> int:
    rows = await _sql(
        "SELECT count(*) AS n FROM page_publications WHERE tenant_id = :t",
        {"t": tenant_id},
    )
    return int(rows[0]["n"])


async def _actions(tenant_id: str) -> list[str]:
    rows = await _sql(
        "SELECT action_type FROM ai_usage_log WHERE tenant_id = :t", {"t": tenant_id}
    )
    return sorted(r["action_type"] for r in rows)


GOOD = json.dumps(
    {
        "blocks": {
            "b1": {"title": "트러플 향이 머무는 식탁", "button_url": "#해킹"},
            "b2": {"title": "성수동 골목의 작은 이탈리아", "nope": "없는 칸"},
            "b3": {"title": "손님들이 남긴 이야기"},
        },
        "review": {"b2": ["description"]},
    },
    ensure_ascii=False,
)


class TestBuild:
    async def test_start_once_then_pages(
        self, client, auth_headers, test_tenant, templates, monkeypatch
    ):
        tid = test_tenant["id"]
        published_before = await _publications(tid)
        model = _Model(monkeypatch, GOOD)
        body = _body(templates["a"], photos=["https://cdn.example.com/my-shop.jpg"])
        resp = await client.post(URL, json=body, headers=auth_headers)
        assert resp.status_code == 200, resp.text
        job = resp.json()["data"]
        assert job["switched"] is False
        assert [p["status"] for p in job["pages"]] == ["pending", "pending"]
        assert job["usage"]["used"] == 1
        # 같은 요청을 다시 — 횟수 · 버전이 두 번 생기지 않는다
        again = await client.post(URL, json=body, headers=auth_headers)
        assert again.json()["data"]["usage"]["used"] == 1
        assert await _actions(tid) == [ai_start.ACTION_BUILD]
        backups = await _sql(
            "SELECT page_key FROM page_versions WHERE tenant_id = :t AND memo = :m",
            {"t": tid, "m": ai_start_build.BACKUP_MEMO},
        )
        assert sorted(r["page_key"] for r in backups) == ["home", "story"]
        old_ids = {s["id"] for s in await _home(tid)}

        rid = body["request_id"]
        resp = await client.post(f"{URL}/{rid}/pages/home", headers=auth_headers)
        assert resp.status_code == 200, resp.text
        assert resp.json()["data"]["pages"][0]["status"] == "done"
        home = await _home(tid)
        # 구성안 순서대로 새 블록 — 지금 블록은 초안에서 뺐다
        assert [s["label"] for s in home] == ["소개", "메인 비주얼", "손님 후기"]
        assert not old_ids & {s["id"] for s in home}
        intro, hero, review = home
        assert intro["settings"]["title"] == "트러플 향이 머무는 식탁"
        assert intro["sample"]["title"] is False
        # 링크 칸 · 없는 칸은 AI 가 바꾸지 못한다
        assert intro["settings"]["button_url"] == "/a-about"
        assert intro["sample"]["description"] is True
        assert hero["settings"]["title"] == "성수동 골목의 작은 이탈리아"
        # 고객 사진이 사진 칸에
        assert hero["settings"]["image_url"] == "https://cdn.example.com/my-shop.jpg"
        assert hero["sample"]["image_url"] is False
        assert hero["style"] == {"review": ["description"]}
        # 후기 블록 — 사실 칸(전화)은 예시 그대로 + 확인 필요
        assert review["settings"]["phone"] == "02-000-0000"
        assert review["style"] == {"review": ["phone"]}
        # AI 에 보낸 것 — 사실 · 링크 칸은 빼고, 답한 질문
        human = model.messages[1].content
        assert "트러플 파스타" in human
        assert "02-000-0000" not in human
        assert "/a-about" not in human

        # 이미 만든 페이지는 다시 부르지 않는다
        calls = model.calls
        resp = await client.post(f"{URL}/{rid}/pages/home", headers=auth_headers)
        assert resp.status_code == 200
        assert model.calls == calls
        resp = await client.post(f"{URL}/{rid}/pages/story", headers=auth_headers)
        assert [p["status"] for p in resp.json()["data"]["pages"]] == ["done", "done"]
        status_resp = await client.get(f"{URL}/{rid}", headers=auth_headers)
        assert status_resp.json()["data"]["usage"]["used"] == 1
        assert sorted(set(await _actions(tid))) == [
            ai_start.ACTION_BUILD,
            ai_start.ACTION_PAGE,
        ]
        # 초안만 — 공개본은 그대로 (발행 기록이 늘지 않음)
        assert await _publications(tid) == published_before

    async def test_failed_page_retry(
        self, client, auth_headers, test_tenant, templates, monkeypatch
    ):
        tid = test_tenant["id"]
        _Model(monkeypatch, TimeoutError())
        body = _body(templates["a"])
        await client.post(URL, json=body, headers=auth_headers)
        before = [s["id"] for s in await _home(tid)]
        rid = body["request_id"]
        resp = await client.post(f"{URL}/{rid}/pages/home", headers=auth_headers)
        page = resp.json()["data"]["pages"][0]
        assert page["status"] == "failed"
        assert "다시 만들기" in page["message"]
        assert [s["id"] for s in await _home(tid)] == before
        # 답 형식이 틀려도 실패 — 그 페이지만 다시
        _Model(monkeypatch, "글이 없어요")
        resp = await client.post(f"{URL}/{rid}/pages/home", headers=auth_headers)
        assert resp.json()["data"]["pages"][0]["status"] == "failed"
        _Model(monkeypatch, GOOD)
        resp = await client.post(f"{URL}/{rid}/pages/home", headers=auth_headers)
        assert resp.json()["data"]["pages"][0]["status"] == "done"
        assert (await _actions(tid)).count(ai_start.ACTION_BUILD) == 1

    async def test_switch_needs_confirm(
        self, client, auth_headers, test_tenant, templates, monkeypatch
    ):
        _Model(monkeypatch, GOOD)
        body = _body(templates["b"])
        body["pages"] = [{"key": "home", "refs": ["home:0"]}]
        resp = await client.post(URL, json=body, headers=auth_headers)
        assert resp.status_code == 409
        assert "바로 바뀌어요" in resp.json()["error"]["message"]
        assert await _actions(test_tenant["id"]) == []
        body["confirm_switch"] = True
        resp = await client.post(URL, json=body, headers=auth_headers)
        assert resp.status_code == 200, resp.text
        assert resp.json()["data"]["switched"] is True
        rows = await _sql(
            "SELECT t.code FROM tenant_template_overrides o JOIN templates t"
            " ON t.id = o.template_id WHERE o.tenant_id = :t",
            {"t": test_tenant["id"]},
        )
        assert rows[0]["code"] == templates["b_code"]


class TestGuards:
    async def test_limits_and_checks(
        self,
        client,
        auth_headers,
        viewer_headers,  # noqa: F811
        test_tenant,
        templates,
        monkeypatch,
    ):
        model = _Model(monkeypatch, GOOD)
        tid = test_tenant["id"]
        # 구성안이 템플릿과 맞지 않으면 400
        bad = _body(templates["a"])
        bad["pages"] = [{"key": "home", "refs": ["home:9"]}]
        resp = await client.post(URL, json=bad, headers=auth_headers)
        assert resp.status_code == 400
        bad["pages"] = [{"key": "story", "refs": ["story:0"]}]
        assert (
            await client.post(URL, json=bad, headers=auth_headers)
        ).status_code == 400
        bad = _body(templates["a"], photos=["javascript:alert(1)"])
        assert (
            await client.post(URL, json=bad, headers=auth_headers)
        ).status_code == 400
        # 없는 작업
        missing = f"{URL}/{uuid.uuid4()}"
        assert (await client.get(missing, headers=auth_headers)).status_code == 404
        resp = await client.post(f"{missing}/pages/home", headers=auth_headers)
        assert resp.status_code == 404
        # 보기 전용 · 로그인 없음
        body = _body(templates["a"])
        assert (await client.post(URL, json=body)).status_code == 401
        resp = await client.post(URL, json=body, headers=viewer_headers)
        assert resp.status_code == 403
        # 횟수를 다 썼으면 422 — 무료는 한 달 1번
        await _sql("UPDATE tenants SET plan_type = 'FREE' WHERE id = :t", {"t": tid})
        await _fill_usage(tid, 1, ai_start.ACTION_BUILD)
        resp = await client.post(URL, json=body, headers=auth_headers)
        assert resp.status_code == 422
        assert "다 썼어요" in resp.json()["error"]["message"]
        assert model.calls == 0


class TestQaFixes:
    """T-397 검수에서 찾은 것 — 새로 고침 뒤 이어 만들기 · 확인 필요가 빠지지 않게"""

    async def test_current_job_resumes(
        self, client, auth_headers, test_tenant, templates, monkeypatch
    ):
        _Model(monkeypatch, GOOD)
        tid = test_tenant["id"]
        redis = await get_redis()
        await redis.delete(ai_start_build._current_key(uuid.UUID(tid)))
        resp = await client.get(f"{URL}/current", headers=auth_headers)
        assert resp.status_code == 200, resp.text
        assert resp.json()["data"] is None
        body = _body(templates["a"])
        await client.post(URL, json=body, headers=auth_headers)
        rid = body["request_id"]
        await client.post(f"{URL}/{rid}/pages/home", headers=auth_headers)
        # 새로 고침 — 같은 작업을 찾아 남은 페이지만 이어서, 횟수는 그대로 1번
        resp = await client.get(f"{URL}/current", headers=auth_headers)
        job = resp.json()["data"]
        assert job["request_id"] == rid
        assert [p["status"] for p in job["pages"]] == ["done", "pending"]
        assert job["usage"]["used"] == 1
        resp = await client.post(f"{URL}/{rid}/pages/story", headers=auth_headers)
        assert [p["status"] for p in resp.json()["data"]["pages"]] == ["done", "done"]
        assert (await _actions(tid)).count(ai_start.ACTION_BUILD) == 1
        assert (await client.get(f"{URL}/current")).status_code == 401

    async def test_review_from_plan_and_list_facts(
        self, client, auth_headers, test_tenant, templates, monkeypatch
    ):
        answer = {"blocks": {"b1": {"title": "새 소개"}}, "review": {}}
        _Model(monkeypatch, json.dumps(answer, ensure_ascii=False))
        body = _body(templates["a"])
        # 구성안에서 AI 가 '소개'를 확인 필요로 — 목록에 없는 자리는 무시
        body["pages"] = [
            {
                "key": "home",
                "refs": ["home:1", "home:4"],
                "review": ["home:1", "home:2"],
            }
        ]
        resp = await client.post(URL, json=body, headers=auth_headers)
        assert resp.status_code == 200, resp.text
        rid = body["request_id"]
        await client.post(f"{URL}/{rid}/pages/home", headers=auth_headers)
        intro, menu = await _home(test_tenant["id"])
        assert intro["style"] == {"review": ["*"]}
        # 메뉴 가격은 예시 그대로 두고 그 목록을 확인 필요로
        assert menu["style"] == {"review": ["dishes"]}
        assert "24,000" in menu["settings"]["dishes"]


def test_fact_keys_in_lists():
    keys = ai_start_build._fact_keys(
        {
            "title": "제목",
            "phone": "02",
            "dishes": [{"name": "파스타", "price": "1"}],
            "photos": [{"image_url": "/a.jpg"}],
            "tags": ["a", "b"],
        }
    )
    assert keys == ["dishes", "phone"]


class TestStyleKeepsReview:
    async def test_design_save_keeps_review(
        self, client, auth_headers, test_tenant, templates, monkeypatch
    ):
        _Model(monkeypatch, GOOD)
        body = _body(templates["a"])
        await client.post(URL, json=body, headers=auth_headers)
        await client.post(
            f"{URL}/{body['request_id']}/pages/home", headers=auth_headers
        )
        hero = next(
            s for s in await _home(test_tenant["id"]) if s["label"] == "메인 비주얼"
        )
        resp = await client.put(
            f"/api/v1/sections/{hero['id']}/style",
            json={"style": {"pc": {"paddingTop": 40}, "review": []}},
            headers=auth_headers,
        )
        assert resp.status_code == 200, resp.text
        hero = next(
            s for s in await _home(test_tenant["id"]) if s["label"] == "메인 비주얼"
        )
        assert hero["style"]["review"] == ["description"]
        assert hero["style"]["pc"]["paddingTop"] == 40


def test_parse_texts_limits():
    blocks = [{"ref": "home:0", "item": {"settings": {"title": "짧은 제목"}}}]
    texts, review = ai_start_build.parse_texts(
        json.dumps(
            {"blocks": {"b1": {"title": "가" * 100}}, "review": {"b1": ["title", "x"]}}
        ),
        blocks,
    )
    assert texts == {}
    assert review == {0: {"title"}}
    with pytest.raises(ValueError):
        ai_start_build.parse_texts('{"review": {}}', blocks)
