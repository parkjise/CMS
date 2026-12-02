"""콘텐츠 번역 · 좌우 비교 · 번역 갱신 필요 · AI 번역 초안 (T-285, V3-21 · CM-08 ②)."""

# ruff: noqa: F811 (픽스처 인자)

import json
import uuid

import pytest
from httpx import AsyncClient

from app.services import ai as ai_service
from app.services import feature as feature_service
from app.services import site_cache
from tests.test_content_history import ITEMS, _body, _item
from tests.test_content_types import _URL, _sql, contents_on  # noqa: F401 (픽스처)
from tests.test_data_binding import _public_sections, _setting

TRANSLATIONS = "/api/v1/contents/translations"
LOCALES = "/api/v1/site-settings/locales"
AI = "/api/v1/ai/assist/content_translate"


@pytest.fixture(autouse=True)
def no_purge(monkeypatch) -> None:
    async def fake_purge(_db, _tenant_id):
        return True

    monkeypatch.setattr(site_cache, "purge_site", fake_purge)


async def _switch(tenant_id: str, key: str) -> None:
    await _sql(
        "INSERT INTO tenant_features (id, tenant_id, feature_id, is_enabled,"
        " enabled_at, created_at, updated_at) SELECT gen_random_uuid(), :t, id,"
        " true, now(), now(), now() FROM features WHERE key = :k"
        " ON CONFLICT ON CONSTRAINT uq_tenant_features_pair DO NOTHING",
        {"t": tenant_id, "k": key},
    )
    await feature_service.invalidate_cache(tenant_id)


@pytest.fixture
async def langs(client: AsyncClient, auth_headers: dict, contents_on: dict):
    await _switch(contents_on["id"], "SITE_LANGUAGES")
    resp = await client.put(LOCALES, headers=auth_headers, json={"locales": ["en"]})
    assert resp.status_code == 200, resp.text
    yield contents_on
    await _sql(
        "DELETE FROM ai_usage_log WHERE tenant_id = :t", {"t": contents_on["id"]}
    )


async def _type(client: AsyncClient, headers: dict) -> dict:
    resp = await client.post(
        _URL, headers=headers, json={"name": "서비스", "type_key": "service"}
    )
    assert resp.status_code == 201, resp.text
    t = resp.json()["data"]
    resp = await client.put(
        f"{_URL}/{t['id']}/fields",
        headers=headers,
        json={
            "fields": [
                {"label": "한 줄 소개", "field_key": "tagline", "field_type": "TEXT"},
                {"label": "가격", "field_key": "price", "field_type": "NUMBER"},
            ]
        },
    )
    assert resp.status_code == 200, resp.text
    return t


def _path(item_id: str, locale: str = "en") -> str:
    return f"{ITEMS}/{item_id}/translations/{locale}"


async def _save(client, headers, item_id: str, **body):
    payload = {"title": "Implant", "summary": "Long lasting", "status": "PUBLISHED"}
    return await client.put(_path(item_id), headers=headers, json={**payload, **body})


class TestRules:
    async def test_switch_and_locale(
        self, client: AsyncClient, auth_headers: dict, contents_on: dict
    ):
        t = await _type(client, auth_headers)
        item = await _item(client, auth_headers, t["id"], title="임플란트")
        off = await client.get(_path(item["id"]), headers=auth_headers)
        assert off.status_code == 403
        await _switch(contents_on["id"], "SITE_LANGUAGES")
        not_on = await client.get(_path(item["id"]), headers=auth_headers)
        assert not_on.status_code == 400
        assert not_on.json()["error"]["field"] == "locale"
        same = await client.get(_path(item["id"], "ko"), headers=auth_headers)
        assert same.status_code == 400

    async def test_only_text_fields_and_originals(
        self, client: AsyncClient, auth_headers: dict, langs: dict
    ):
        t = await _type(client, auth_headers)
        item = await _item(
            client,
            auth_headers,
            t["id"],
            title="임플란트",
            data={"tagline": "오래 써요", "price": 100},
        )
        bad = await _save(client, auth_headers, item["id"], data={"price": 5})
        assert bad.status_code == 400
        assert bad.json()["error"]["field"] == "data.price"
        ok = await _save(client, auth_headers, item["id"], data={"tagline": "Lasts"})
        assert ok.status_code == 200, ok.text
        detail = ok.json()["data"]
        assert detail["translation"]["data"] == {"tagline": "Lasts", "price": 100}
        assert [f["field_key"] for f in detail["fields"]] == ["tagline"]
        # 번역에서 또 번역하지 않는다
        again = await client.get(
            _path(str(detail["translation"]["id"])), headers=auth_headers
        )
        assert again.status_code == 400


class TestOverviewAndChanges:
    async def test_needs_update_only_for_text_changes(
        self, client: AsyncClient, auth_headers: dict, langs: dict
    ):
        t = await _type(client, auth_headers)
        first = await _item(client, auth_headers, t["id"], title="임플란트")
        second = await _item(client, auth_headers, t["id"], title="미백")
        rows = (
            await client.get(
                TRANSLATIONS,
                headers=auth_headers,
                params={"type_id": t["id"], "locale": "en"},
            )
        ).json()["data"]
        assert [(r["title"], r["translation"]) for r in rows] == [
            ("임플란트", None),
            ("미백", None),
        ]
        await _save(client, auth_headers, first["id"])

        # 번역하지 않는 칸만 바꾸면 갱신 필요 아님
        await client.patch(
            f"{ITEMS}/{first['id']}", headers=auth_headers, json={"data": {"price": 5}}
        )
        rows = (
            await client.get(
                TRANSLATIONS,
                headers=auth_headers,
                params={"type_id": t["id"], "locale": "en"},
            )
        ).json()["data"]
        assert rows[0]["translation"]["title"] == "Implant"
        assert rows[0]["needs_update"] is False

        await client.patch(
            f"{ITEMS}/{first['id']}",
            headers=auth_headers,
            json={"title": "임플란트 상담", "body": _body("새 안내")},
        )
        detail = (await client.get(_path(first["id"]), headers=auth_headers)).json()[
            "data"
        ]
        assert detail["needs_update"] is True
        assert [(c["label"], c["before"], c["after"]) for c in detail["changes"]] == [
            ("제목", "임플란트", "임플란트 상담"),
            ("본문", "", "새 안내"),
        ]
        # 다시 저장하면 지금 원문을 본 것으로
        await _save(client, auth_headers, first["id"], title="Implant consult")
        detail = (await client.get(_path(first["id"]), headers=auth_headers)).json()[
            "data"
        ]
        assert detail["needs_update"] is False and detail["changes"] == []
        assert second["id"]

    async def test_translations_stay_out_of_lists_and_counts(
        self, client: AsyncClient, auth_headers: dict, langs: dict
    ):
        t = await _type(client, auth_headers)
        a = await _item(client, auth_headers, t["id"], title="임플란트")
        b = await _item(client, auth_headers, t["id"], title="미백")
        await _save(client, auth_headers, a["id"])
        listed = (
            await client.get(ITEMS, headers=auth_headers, params={"type_id": t["id"]})
        ).json()["data"]
        assert {i["title"] for i in listed["items"]} == {"임플란트", "미백"}
        types = (await client.get(_URL, headers=auth_headers)).json()["data"]
        mine = next(x for x in types["types"] if x["id"] == t["id"])
        assert mine["item_count"] == 2
        order = await client.patch(
            f"{ITEMS}/order",
            headers=auth_headers,
            json={"type_id": t["id"], "ids": [b["id"], a["id"]]},
        )
        assert order.status_code == 200, order.text


class TestPublic:
    async def test_language_pages_show_published_translations(
        self, client: AsyncClient, auth_headers: dict, langs: dict
    ):
        t = await _type(client, auth_headers)
        a = await _item(client, auth_headers, t["id"], title="임플란트")
        b = await _item(client, auth_headers, t["id"], title="미백")
        await _save(client, auth_headers, a["id"])
        await _save(client, auth_headers, b["id"], title="Whitening", status="DRAFT")
        url = f"/api/public/site/{langs['slug']}/content-types/{t['id']}/items"

        async def titles(**params) -> list[str]:
            resp = await client.get(url, params=params)
            assert resp.status_code == 200, resp.text
            return [i["title"] for i in resp.json()["data"]]

        assert await titles() == ["임플란트", "미백"]
        # 초안 번역은 원문으로
        assert await titles(locale="en") == ["Implant", "미백"]

        # 언어 페이지에 연결한 위젯도 그 언어로 (T-282 데이터 연결)
        section_id = str(uuid.uuid4())
        await _sql(
            "INSERT INTO sections (id, tenant_id, section_type, label,"
            " display_order, page_key, is_active, data_source, created_at,"
            " updated_at) VALUES (:id, :t, 'CARD_GRID', '카드', 0, 'en', true,"
            " CAST(:ds AS jsonb), now(), now())",
            {
                "id": section_id,
                "t": langs["id"],
                "ds": json.dumps(
                    {
                        "mode": "content",
                        "source": {"kind": "content_type", "id": t["id"]},
                        "mapping": {"title": "title"},
                    }
                ),
            },
        )
        sections = {s.id: s for s in await _public_sections(langs["id"])}
        cards = json.loads(_setting(sections[uuid.UUID(section_id)], "cards") or "[]")
        assert [c["title"] for c in cards] == ["Implant", "미백"]

        # 번역을 지우면 원문
        gone = await client.delete(_path(a["id"]), headers=auth_headers)
        assert gone.status_code == 200
        assert await titles(locale="en") == ["임플란트", "미백"]


class TestAiDraft:
    async def test_translate_draft_keeps_known_fields(
        self, client: AsyncClient, auth_headers: dict, langs: dict, monkeypatch
    ):
        await _switch(langs["id"], "AI_SITE_ASSIST")
        t = await _type(client, auth_headers)
        item = await _item(
            client,
            auth_headers,
            t["id"],
            title="임플란트",
            summary="오래 쓰는 치아",
            body=_body("상담은 무료예요"),
            data={"tagline": "평생 관리", "price": 100},
        )
        seen: list[str] = []

        async def fake_call(messages):
            seen.append("\n".join(str(m.content) for m in messages))
            return (
                json.dumps(
                    {
                        "title": "Dental implant",
                        "summary": "Lasting teeth",
                        "body": [{"type": "p", "text": "Consultation is free"}],
                        "fields": {"tagline": "Lifetime care", "price": "1", "x": "y"},
                    }
                ),
                40,
            )

        monkeypatch.setattr(ai_service, "_call_model", fake_call)
        no_locale = await client.post(
            AI, headers=auth_headers, json={"item_id": item["id"]}
        )
        assert no_locale.status_code == 400
        resp = await client.post(
            AI, headers=auth_headers, json={"item_id": item["id"], "locale": "en"}
        )
        assert resp.status_code == 200, resp.text
        result = resp.json()["data"]["result"]
        assert result["title"] == "Dental implant"
        assert result["fields"] == {"tagline": "Lifetime care"}
        assert result["body"] == [{"type": "p", "text": "Consultation is free"}]
        assert "English" in seen[0] and "평생 관리" in seen[0]
        assert "상담은 무료예요" in seen[0]
