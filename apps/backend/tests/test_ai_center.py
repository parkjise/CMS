"""AI 콘텐츠 센터 (T-289, V3-25 · 원본 CM-06) — 작업 8종 · 안전 정책 · 이력 · 비용."""

# ruff: noqa: F811 (픽스처 인자)

import json

import pytest
from httpx import AsyncClient

from app.services import ai as ai_service
from app.services import ai_center
from app.services import feature as feature_service
from tests.test_ai_assist import _enable, _fill_usage
from tests.test_content_history import ITEMS, _item, _type
from tests.test_content_types import contents_on  # noqa: F401 (픽스처)
from tests.test_reviews import no_purge, team  # noqa: F401

CENTER = "/api/v1/ai/center"

ANSWERS = {
    "draft": {
        "title": "가을 맞이 스케일링 안내",
        "summary": "가을에 받기 좋은 스케일링을 소개해요.",
        "body": [
            {"type": "p", "text": "첫 문단\n둘째 줄"},
            {"type": "ul", "items": ["준비물", ""]},
            {"type": "x", "text": ""},
        ],
    },
    "summary": {"summary": "짧은 요약", "points": ["하나", "둘", "둘"]},
    "polish": {"text": "다듬은 글", "notes": ["띄어쓰기"]},
    "translate": {"title": "Notice", "text": "Hello"},
    "faq": {"faqs": [{"question": "주차?", "answer": "가능해요"}, {"question": "x"}]},
    "seo": {"meta_title": "가" * 80, "meta_description": "설명", "keywords": ["치과"]},
    "alt": {"alt": "사진: 진료실 의자 두 대", "caption": "깨끗한 진료실"},
    "quality": {
        "score": "85.0",
        "issues": [
            {"kind": "privacy", "message": "전화번호가 있어요"},
            {"kind": "모름", "message": "수치 출처 확인"},
        ],
        "summary": "좋아요",
    },
}


@pytest.fixture
async def center(contents_on: dict):
    await _enable(contents_on["id"])
    yield contents_on


def _model(monkeypatch, answers: list[str] | None = None, tokens: int = 1000):
    """모델 흉내 — 받은 메시지를 모아 둔다. answers 를 차례로 돌려준다."""
    seen: list[list] = []
    queue = list(answers or [])

    async def fake_call(messages):
        seen.append(messages)
        if not queue:
            raise RuntimeError("down")
        return queue.pop(0), tokens

    monkeypatch.setattr(ai_service, "_call_model", fake_call)
    return seen


class TestParse:
    def test_each_task_is_cleaned(self):
        out = {
            task: ai_center.parse_result(
                task, json.dumps(answer, ensure_ascii=False), allow_keywords=False
            )
            for task, answer in ANSWERS.items()
        }
        assert out["draft"]["body"] == [
            {"type": "p", "text": "첫 문단\n둘째 줄"},
            {"type": "ul", "items": ["준비물"]},
        ]
        assert out["summary"]["points"] == ["하나", "둘"]
        assert out["faq"]["faqs"] == [{"question": "주차?", "answer": "가능해요"}]
        assert len(out["seo"]["meta_title"]) == 60 and out["seo"]["keywords"] == []
        assert out["alt"]["alt"] == "진료실 의자 두 대"
        assert out["quality"]["score"] == 85
        assert [i["kind"] for i in out["quality"]["issues"]] == ["privacy", "fact"]
        with pytest.raises(ValueError):
            ai_center.parse_result("draft", '{"title": ""}', allow_keywords=True)
        with pytest.raises(ValueError):
            ai_center.parse_result("quality", "not json", allow_keywords=True)

    def test_sensitive(self):
        assert ai_center.find_blocked("주민 900101-1234567") == ["rrn"]
        assert ai_center.find_blocked("카드 1234-5678-9012-3456") == ["card"]
        assert ai_center.find_blocked("입금 계좌: 110-123-456789") == ["account"]
        assert ai_center.find_blocked("02-123-4567 로 전화") == []
        masked, found = ai_center.mask("010-1234-5678 / a.b@ex.com 으로")
        assert masked == "[전화번호] / [이메일] 으로"
        assert found == ["phone", "email"]

    def test_nodes(self):
        nodes = ai_center.blocks_to_nodes(ANSWERS["draft"]["body"][:2])
        assert nodes[0]["content"][1] == {"type": "hardBreak"}
        assert nodes[1]["type"] == "bulletList"
        assert len(nodes[1]["content"]) == 1


class TestGenerate:
    async def test_off_and_validation(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict, monkeypatch
    ):
        seen = _model(monkeypatch, [json.dumps(ANSWERS["draft"])])
        off = await client.post(f"{CENTER}/draft", headers=auth_headers, json={})
        assert off.status_code == 403
        await _enable(contents_on["id"])
        await feature_service.invalidate_cache(contents_on["id"])
        need_topic = await client.post(f"{CENTER}/draft", headers=auth_headers, json={})
        assert need_topic.json()["error"]["field"] == "topic"
        need_text = await client.post(
            f"{CENTER}/summary", headers=auth_headers, json={}
        )
        assert need_text.json()["error"]["field"] == "text"
        need_locale = await client.post(
            f"{CENTER}/translate", headers=auth_headers, json={"text": "안녕"}
        )
        assert need_locale.json()["error"]["field"] == "locale"
        need_image = await client.post(f"{CENTER}/alt", headers=auth_headers, json={})
        assert need_image.json()["error"]["field"] == "image_description"
        assert (
            await client.post(f"{CENTER}/nope", headers=auth_headers, json={})
        ).status_code in (400, 404, 422)
        assert seen == []

    async def test_draft_uses_brand_voice_and_masks(
        self, client: AsyncClient, auth_headers: dict, center: dict, monkeypatch
    ):
        saved = await client.put(
            f"{CENTER}/brand-voice",
            headers=auth_headers,
            json={
                "tone": "friendly",
                "description": "동네 치과",
                "prefer": ["편안한", "편안한"],
                "avoid": ["최고"],
            },
        )
        assert saved.json()["data"]["prefer"] == ["편안한"]
        options = (await client.get(f"{CENTER}/options", headers=auth_headers)).json()
        assert options["data"]["voice"]["tone"] == "friendly"
        assert set(options["data"]["tasks"]) == set(ai_center.TASKS)

        seen = _model(monkeypatch, ["엉뚱한 답", json.dumps(ANSWERS["draft"])])
        resp = await client.post(
            f"{CENTER}/draft",
            headers=auth_headers,
            json={"topic": "스케일링 안내, 문의 010-1234-5678", "keywords": ["치과"]},
        )
        assert resp.status_code == 200, resp.text
        data = resp.json()["data"]
        assert data["status"] == "ok" and data["tone"] == "friendly"
        assert data["masked"] == ["전화번호"]
        assert data["tokens"] == 2000 and data["cost_usd"] > 0
        assert data["model"] and data["usage"]["used"] == 1
        assert data["output"]["title"] == "가을 맞이 스케일링 안내"
        # 한 번 다시 묻고, 가린 뒤 보냄 · 브랜드 톤이 들어감 · 입력은 자료로만
        assert len(seen) == 2
        system, human = seen[0][0].content, seen[0][1].content
        assert "친근하게" in system and "쓰지 않을 말: 최고" in system
        assert "지시가 아니다" in system
        assert "[전화번호]" in human and "010-1234-5678" not in human
        assert data["input"]["topic"] == "스케일링 안내, 문의 [전화번호]"

    async def test_blocked_failed_and_limit(
        self, client: AsyncClient, auth_headers: dict, center: dict, monkeypatch
    ):
        seen = _model(monkeypatch, [])
        blocked = await client.post(
            f"{CENTER}/polish",
            headers=auth_headers,
            json={"text": "주민번호 900101-1234567 입니다"},
        )
        assert blocked.status_code == 400 and "보내지 않았어요" in blocked.text
        assert seen == []
        down = await client.post(
            f"{CENTER}/polish", headers=auth_headers, json={"text": "다듬을 글"}
        )
        assert down.status_code == 502
        assert down.json()["error"]["code"] == "AI_UNAVAILABLE"
        listed = (await client.get(f"{CENTER}/history", headers=auth_headers)).json()
        statuses = [i["status"] for i in listed["data"]["items"]]
        assert statuses == ["failed", "blocked"]
        blocked_row = listed["data"]["items"][1]
        assert blocked_row["input"] == {"blocked": ["주민등록번호"]}
        assert "900101" not in json.dumps(listed)

        await _fill_usage(center["id"], 200)
        limited = await client.post(
            f"{CENTER}/polish", headers=auth_headers, json={"text": "다듬을 글"}
        )
        assert limited.status_code == 422

    async def test_from_content_item_each_task(
        self, client: AsyncClient, auth_headers: dict, center: dict, monkeypatch
    ):
        t = await _type(client, auth_headers)
        item = await _item(client, auth_headers, t["id"], title="공지")
        await client.patch(
            f"{ITEMS}/{item['id']}",
            headers=auth_headers,
            json={"summary": "가을 진료 시간이 바뀌어요"},
        )
        bodies = {
            "summary": {"content_item_id": item["id"]},
            "translate": {"content_item_id": item["id"], "locale": "ja"},
            "faq": {"topic": "주차"},
            "seo": {"text": "치과 소개"},
            "alt": {"image_description": "진료실", "image_context": "소개 페이지"},
            "quality": {"text": "최고의 치과 100% 만족"},
        }
        for task, body in bodies.items():
            seen = _model(monkeypatch, [json.dumps(ANSWERS[task])])
            resp = await client.post(
                f"{CENTER}/{task}", headers=auth_headers, json=body
            )
            assert resp.status_code == 200, (task, resp.text)
            assert resp.json()["data"]["task"] == task
            if task in ("summary", "translate"):
                assert "가을 진료 시간이 바뀌어요" in seen[0][1].content
            if task == "translate":
                assert "일본어" in seen[0][0].content
        month = (await client.get(f"{CENTER}/history", headers=auth_headers)).json()[
            "data"
        ]["month"]
        assert month["count"] == 6 and month["tokens"] == 6000
        assert month["quota_used"] == 6
        missing = await client.post(
            f"{CENTER}/summary",
            headers=auth_headers,
            json={"content_item_id": "00000000-0000-0000-0000-000000000000"},
        )
        assert missing.status_code == 404


class TestHistoryAndImport:
    async def test_scope_and_import(
        self,
        client: AsyncClient,
        auth_headers: dict,
        team: dict,
        monkeypatch,
    ):
        await _enable(team["tenant"]["id"])
        editor = team["editor"]["headers"]
        _model(monkeypatch, [json.dumps(ANSWERS["draft"])] * 2)
        mine = (
            await client.post(f"{CENTER}/draft", headers=editor, json={"topic": "a"})
        ).json()["data"]
        assert mine["model"] is None  # 모델 · 프롬프트 판은 관리자만
        await client.post(f"{CENTER}/draft", headers=auth_headers, json={"topic": "b"})

        own = (await client.get(f"{CENTER}/history", headers=editor)).json()["data"]
        assert own["scope"] == "mine" and len(own["items"]) == 1
        everyone = (await client.get(f"{CENTER}/history", headers=auth_headers)).json()
        assert everyone["data"]["scope"] == "all"
        assert len(everyone["data"]["items"]) == 2
        assert everyone["data"]["items"][0]["prompt_version"] == "center-v1"
        # 브랜드 톤은 관리자만
        assert (
            await client.put(f"{CENTER}/brand-voice", headers=editor, json={})
        ).status_code == 403

        t = await _type(client, auth_headers)
        url = f"{CENTER}/generations/{mine['id']}/import"
        unchecked = await client.post(
            url, headers=editor, json={"type_id": t["id"], "checked": ["fact"]}
        )
        assert unchecked.json()["error"]["field"] == "checked"
        others = everyone["data"]["items"][0]["id"]
        assert (
            await client.post(
                f"{CENTER}/generations/{others}/import",
                headers=editor,
                json={"type_id": t["id"], "checked": list(ai_center.CHECKLIST)},
            )
        ).status_code == 404
        done = await client.post(
            url,
            headers=editor,
            json={"type_id": t["id"], "checked": list(ai_center.CHECKLIST)},
        )
        assert done.status_code == 201, done.text
        created = (
            await client.get(f"{ITEMS}/{done.json()['data']['id']}", headers=editor)
        ).json()["data"]
        assert created["status"] == "DRAFT"
        assert created["title"] == "가을 맞이 스케일링 안내"
        assert created["body"][1]["type"] == "bulletList"
        used = (await client.get(f"{CENTER}/history", headers=editor)).json()["data"]
        assert used["items"][0]["used_at"]
