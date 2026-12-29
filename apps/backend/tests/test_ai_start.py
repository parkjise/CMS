"""AI 로 처음 만들기 · 짧은 질문 · 구성안 (스튜디오 기획 14.1 ②, T-394)"""

import json
import uuid

import pytest

from app.models.template import Template
from app.services import ai as ai_service
from app.services import ai_start
from app.services import feature as feature_service
from tests.test_ai_assist import _enable, _fill_usage
from tests.test_code_layout import _sql
from tests.test_tenant_viewer import viewer_headers  # noqa: F401 (픽스처)

QUESTIONS = "/api/v1/ai/start/questions"
PLAN = "/api/v1/ai/start/plan"
USAGE = "/api/v1/ai/start/usage"
BRIEF = {
    "industry": "RESTAURANT",
    "description": "성수동 이탈리안 식당이에요. 메뉴와 오시는 길을 보여주고 싶어요.",
}


class _Model:
    """모델 대신 — 받은 안내문을 남기고 정한 답을 돌려준다"""

    def __init__(self, monkeypatch, answer: str | Exception) -> None:
        self.messages: list = []
        self.calls = 0
        self.answer = answer
        monkeypatch.setattr(ai_service, "_call_model", self)

    async def __call__(self, messages, **_options):
        self.messages = messages
        self.calls += 1
        if isinstance(self.answer, Exception):
            raise self.answer
        return self.answer, 55


def _template(code: str, name: str, kind: str) -> Template:
    return Template(
        id=uuid.uuid4(),
        code=code,
        name=name,
        template_type=kind,
        renderer="code",
        description=f"{name} 설명",
    )


OLIVA = _template("TPL_OLIVA", "올리바", "RESTAURANT")
DYNA = _template("TPL_DYNA", "다이나", "GENERAL")


@pytest.fixture(autouse=True)
async def _setup(test_tenant: dict, monkeypatch):
    async def fake_candidates(_db, _tenant_id):
        return [OLIVA, DYNA]

    monkeypatch.setattr(ai_start, "candidates", fake_candidates)
    await _sql(
        "UPDATE tenants SET plan_type = 'STANDARD' WHERE id = :t",
        {"t": test_tenant["id"]},
    )
    await _enable(test_tenant["id"], "AI_COPY_SUGGEST")
    await feature_service.invalidate_cache(test_tenant["id"])
    yield
    for table in ("ai_usage_log", "tenant_features"):
        await _sql(
            f"DELETE FROM {table} WHERE tenant_id = :t", {"t": test_tenant["id"]}
        )
    await feature_service.invalidate_cache(test_tenant["id"])


async def _logged(tenant_id: str) -> list[str]:
    rows = await _sql(
        "SELECT action_type FROM ai_usage_log WHERE tenant_id = :t",
        {"t": tenant_id},
    )
    return [r["action_type"] for r in rows]


class TestQuestions:
    async def test_ai_questions(self, client, auth_headers, test_tenant, monkeypatch):
        model = _Model(
            monkeypatch,
            json.dumps(
                {
                    "questions": [
                        {"text": "가장 알리고 싶은 것은?", "choices": ["메뉴", "예약"]},
                        {"text": "영업시간", "placeholder": "예: 11:30–21:30"},
                        {"text": "  "},
                        {"text": "주차가 되나요?", "choices": ["네"]},
                        {"text": "넷째 질문은 버린다"},
                    ]
                },
                ensure_ascii=False,
            ),
        )
        resp = await client.post(QUESTIONS, json=BRIEF, headers=auth_headers)
        assert resp.status_code == 200, resp.text
        data = resp.json()["data"]
        assert data["source"] == "ai"
        qs = data["questions"]
        assert [q["id"] for q in qs] == ["q1", "q2", "q3"]
        assert qs[0]["kind"] == "choice"
        assert qs[0]["choices"] == ["메뉴", "예약"]
        assert qs[1] == {
            "id": "q2",
            "text": "영업시간",
            "kind": "text",
            "choices": [],
            "placeholder": "예: 11:30–21:30",
        }
        # 고를 것이 하나뿐이면 직접 쓰는 질문
        assert qs[2]["kind"] == "text"
        assert data["usage"]["remaining"] == 5
        # AI 에는 업종 이름 · 소개만 — 사업체 id 는 보내지 않는다
        human = model.messages[1].content
        assert "성수동 이탈리안" in human
        assert "식당 · 카페" in human
        assert test_tenant["id"] not in human
        # 비용은 남기지만 처음 만들기 횟수는 쓰지 않는다
        assert await _logged(test_tenant["id"]) == [ai_start.ACTION_QUESTIONS]
        resp = await client.get(USAGE, headers=auth_headers)
        assert resp.json()["data"]["used"] == 0

    async def test_rule_questions_when_model_fails(
        self, client, auth_headers, test_tenant, monkeypatch
    ):
        _Model(monkeypatch, TimeoutError())
        resp = await client.post(QUESTIONS, json=BRIEF, headers=auth_headers)
        assert resp.status_code == 200, resp.text
        data = resp.json()["data"]
        assert data["source"] == "rule"
        assert [q["text"] for q in data["questions"]] == [
            "가장 알리고 싶은 것은?",
            "예약은 어떻게 받나요?",
            "영업시간",
        ]
        assert await _logged(test_tenant["id"]) == []

        # 형식이 틀린 답 — 비용은 남기고 기본 질문
        _Model(monkeypatch, "질문이 없어요")
        resp = await client.post(
            QUESTIONS, json={**BRIEF, "industry": "HOSPITAL"}, headers=auth_headers
        )
        data = resp.json()["data"]
        assert data["source"] == "rule"
        assert data["questions"][2]["text"] == "진료시간"
        assert await _logged(test_tenant["id"]) == [ai_start.ACTION_QUESTIONS]


class TestPlan:
    async def test_ai_plan_only_template_blocks(
        self, client, auth_headers, test_tenant, monkeypatch
    ):
        menu_page = next(p for p in ai_start.catalog("TPL_OLIVA") if p.key == "menu")
        answer = {
            "templates": [
                {"code": "TPL_NOPE", "reason": "없는 템플릿"},
                {
                    "code": "TPL_OLIVA",
                    "reason": "따뜻한 식당 · 큰 사진",
                    "pages": [
                        {"key": "nope", "blocks": ["nope:0"]},
                        # 다른 페이지 블록 · 같은 블록 두 번 · 없는 자리는 뺀다
                        {
                            "key": "menu",
                            "blocks": ["menu:1", "home:0", "menu:1", "menu:99"],
                        },
                        {"key": "location", "blocks": []},
                    ],
                    "review": ["menu:1"],
                },
                {
                    "code": "TPL_DYNA",
                    "reason": "",
                    "pages": [{"key": "home", "blocks": ["home:2", "home:0"]}],
                },
                {"code": "TPL_OLIVA", "reason": "같은 템플릿은 한 번"},
            ]
        }
        model = _Model(monkeypatch, json.dumps(answer, ensure_ascii=False))
        resp = await client.post(
            PLAN,
            json={
                "brief": BRIEF,
                "answers": [
                    {
                        "id": "q1",
                        "question": "가장 알리고 싶은 것은?",
                        "answer": "메뉴",
                    },
                    {"id": "q2", "question": "영업시간", "answer": ""},
                ],
            },
            headers=auth_headers,
        )
        assert resp.status_code == 200, resp.text
        data = resp.json()["data"]
        assert data["source"] == "ai"
        plans = data["plans"]
        assert [p["code"] for p in plans] == ["TPL_OLIVA", "TPL_DYNA"]
        oliva = plans[0]
        assert oliva["template_id"] == str(OLIVA.id)
        assert oliva["reason"] == "따뜻한 식당 · 큰 사진"
        # 홈을 빼먹으면 템플릿 홈을 맨 앞에
        assert [p["key"] for p in oliva["pages"]] == ["home", "menu"]
        menu = oliva["pages"][1]
        assert menu["title"] == menu_page.title
        assert [b["ref"] for b in menu["blocks"]] == ["menu:1"]
        assert menu["blocks"][0]["review"] is True
        dyna = plans[1]
        assert dyna["reason"] == "사장님 소개에 어울리는 템플릿이에요."
        assert [b["ref"] for b in dyna["pages"][0]["blocks"]] == ["home:2", "home:0"]
        # 더하기용 전체 목록
        assert {"TPL_OLIVA", "TPL_DYNA"} <= set(data["catalogs"])
        assert data["catalogs"]["TPL_OLIVA"][0]["key"] == "home"

        # AI 에는 답한 질문만, 후보 템플릿 페이지 · 블록 자리
        human = model.messages[1].content
        assert '"answer": "메뉴"' in human
        assert "영업시간" not in human
        assert '"ref": "menu:1"' in human
        assert await _logged(test_tenant["id"]) == [ai_start.ACTION_PLAN]
        assert data["usage"]["used"] == 0

    async def test_fill_missing_plans_with_rule(
        self, client, auth_headers, monkeypatch
    ):
        answer = {
            "templates": [
                {
                    "code": "TPL_DYNA",
                    "reason": "깔끔한 범용",
                    "pages": [{"key": "home", "blocks": ["home:0"]}],
                }
            ]
        }
        _Model(monkeypatch, json.dumps(answer, ensure_ascii=False))
        resp = await client.post(PLAN, json={"brief": BRIEF}, headers=auth_headers)
        data = resp.json()["data"]
        assert data["source"] == "ai"
        assert [p["code"] for p in data["plans"]] == ["TPL_DYNA", "TPL_OLIVA"]
        assert data["plans"][0]["reason"] == "깔끔한 범용"

    async def test_rule_plan_when_model_fails(self, client, auth_headers, monkeypatch):
        _Model(monkeypatch, RuntimeError("키 없음"))
        resp = await client.post(PLAN, json={"brief": BRIEF}, headers=auth_headers)
        assert resp.status_code == 200, resp.text
        data = resp.json()["data"]
        assert data["source"] == "rule"
        # 업종이 같은 템플릿부터
        assert [p["code"] for p in data["plans"]] == ["TPL_OLIVA", "TPL_DYNA"]
        pages = data["plans"][0]["pages"]
        assert pages[0]["key"] == "home"
        assert 2 <= len(pages) <= 1 + ai_start.RULE_PAGE_MAX
        assert all(len(p["blocks"]) <= ai_start.BLOCK_MAX for p in pages)


class TestGuards:
    async def test_login_viewer_feature_and_input(
        self,
        client,
        auth_headers,
        viewer_headers,  # noqa: F811
        test_tenant,
        monkeypatch,
    ):
        model = _Model(monkeypatch, "{}")
        assert (await client.post(QUESTIONS, json=BRIEF)).status_code == 401
        resp = await client.post(QUESTIONS, json=BRIEF, headers=viewer_headers)
        assert resp.status_code == 403
        bad = await client.post(
            QUESTIONS,
            json={**BRIEF, "description": "가" * 301},
            headers=auth_headers,
        )
        assert bad.status_code == 400
        assert bad.json()["error"]["code"] == "VALIDATION_ERROR"
        bad = await client.post(
            PLAN, json={"brief": {**BRIEF, "industry": "BANK"}}, headers=auth_headers
        )
        assert bad.status_code == 400
        await _sql(
            "UPDATE tenant_features SET is_enabled = false WHERE tenant_id = :t",
            {"t": test_tenant["id"]},
        )
        await feature_service.invalidate_cache(test_tenant["id"])
        resp = await client.post(PLAN, json={"brief": BRIEF}, headers=auth_headers)
        assert resp.status_code == 403
        assert model.calls == 0


class TestUsage:
    async def test_only_build_counts_and_plan_limits(
        self, client, auth_headers, test_tenant
    ):
        await _fill_usage(test_tenant["id"], 2, ai_start.ACTION_QUESTIONS)
        await _fill_usage(test_tenant["id"], 1, "COPY_SUGGEST")
        await _fill_usage(test_tenant["id"], 2, ai_start.ACTION_BUILD)
        resp = await client.get(USAGE, headers=auth_headers)
        usage = resp.json()["data"]
        assert (usage["used"], usage["limit"], usage["remaining"]) == (2, 5, 3)
        assert usage["industry"] in {
            None,
            "HOSPITAL",
            "PENSION",
            "RESTAURANT",
            "STARTUP",
            "GENERAL",
        }
        await _sql(
            "UPDATE tenants SET plan_type = 'FREE' WHERE id = :t",
            {"t": test_tenant["id"]},
        )
        resp = await client.get(USAGE, headers=auth_headers)
        usage = resp.json()["data"]
        assert (usage["used"], usage["limit"], usage["remaining"]) == (2, 1, 0)

    async def test_used_up_blocks_questions_and_plan(
        self, client, auth_headers, test_tenant, monkeypatch
    ):
        """T-397 — 다 썼으면 질문 · 구성안도 AI 를 부르지 않고 막는다"""
        calls = []

        async def model(messages, **_options):
            calls.append(messages)
            return "{}", 1

        monkeypatch.setattr(ai_service, "_call_model", model)
        await _sql(
            "UPDATE tenants SET plan_type = 'FREE' WHERE id = :t",
            {"t": test_tenant["id"]},
        )
        await _fill_usage(test_tenant["id"], 1, ai_start.ACTION_BUILD)
        brief = {"industry": "RESTAURANT", "description": "성수동 식당이에요."}
        for url, body in (
            (QUESTIONS, brief),
            (PLAN, {"brief": brief, "answers": []}),
        ):
            resp = await client.post(url, json=body, headers=auth_headers)
            assert resp.status_code == 422, resp.text
            assert resp.json()["error"]["message"] == ai_start.MSG_USED_UP
        assert calls == []
        rows = await _sql(
            "SELECT count(*) AS n FROM ai_usage_log WHERE tenant_id = :t",
            {"t": test_tenant["id"]},
        )
        assert rows[0]["n"] == 1
        assert [ai_start.start_limit(p) for p in ("BASIC", "PREMIUM", None)] == [
            2,
            10,
            1,
        ]


class TestCatalog:
    def test_real_template_pages_and_review(self):
        pages = ai_start.catalog("TPL_OLIVA")
        assert pages[0].key == "home"
        assert all(p.blocks for p in pages)
        refs = [b.ref for p in pages for b in p.blocks]
        assert len(refs) == len(set(refs))
        maps = [b for p in pages for b in p.blocks if b.section_type == "MAP"]
        assert maps and all(b.review for b in maps)

    def test_parse_plan_needs_one(self):
        with pytest.raises(ValueError):
            ai_start.parse_plan('{"templates": []}', [OLIVA], {"TPL_OLIVA": []})
        with pytest.raises(ValueError):
            ai_start.parse_questions('{"questions": [{"text": ""}]}')


def test_json_ignores_extra_text():
    assert ai_start._json('설명 {"a": 1} 덧붙인 글 {"b": 2}') == {"a": 1}
    with pytest.raises(ValueError):
        ai_start._json("JSON 없음")
