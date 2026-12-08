"""사이트 언어 · 언어별 페이지 · 주소 · hreflang 재료 (T-284, V3-20 · CM-08 · G-4)."""

# ruff: noqa: F811 (픽스처 인자)

import pytest
from httpx import AsyncClient

from app.services import feature as feature_service
from tests.test_pages import (
    _URL,
    _add_section,
    _create,
    _list,
    _sql,
    pages_on,  # noqa: F401 (픽스처)
)

LOCALES = "/api/v1/site-settings/locales"


@pytest.fixture
async def langs_on(pages_on: dict):
    await _sql(
        "INSERT INTO tenant_features (id, tenant_id, feature_id, is_enabled,"
        " enabled_at, created_at, updated_at) SELECT gen_random_uuid(), :t, id,"
        " true, now(), now(), now() FROM features WHERE key = 'SITE_LANGUAGES'"
        " ON CONFLICT ON CONSTRAINT uq_tenant_features_pair DO NOTHING",
        {"t": pages_on["id"]},
    )
    await feature_service.invalidate_cache(pages_on["id"])
    yield pages_on


async def _put(client: AsyncClient, headers: dict, codes: list[str]):
    return await client.put(LOCALES, headers=headers, json={"locales": codes})


def _by_key(pages: list[dict]) -> dict[str, dict]:
    return {p["page_key"]: p for p in pages}


async def _pages(client: AsyncClient, headers: dict) -> dict[str, dict]:
    data = await _list(client, headers)
    rows = data["pages"] if isinstance(data, dict) else data
    return _by_key(rows)


async def _sections(tenant_id: str, page_key: str) -> list[str]:
    rows = await _sql(
        "SELECT label FROM sections WHERE tenant_id = :t AND page_key = :p"
        " AND deleted_at IS NULL ORDER BY display_order",
        {"t": tenant_id, "p": page_key},
    )
    return [r[0] for r in rows]


async def _translate(client: AsyncClient, headers: dict, page_id: str, locale: str):
    return await client.post(
        f"{_URL}/{page_id}/translations", headers=headers, json={"locale": locale}
    )


class TestSwitchAndLocales:
    async def test_switch_off(
        self, client: AsyncClient, auth_headers: dict, pages_on: dict
    ):
        view = (await client.get(LOCALES, headers=auth_headers)).json()["data"]
        assert view["enabled"] is False
        assert [loc["code"] for loc in view["locales"]] == ["ko", "en", "ja", "zh"]
        assert [loc["is_on"] for loc in view["locales"]] == [True, False, False, False]
        assert (await _put(client, auth_headers, ["en"])).status_code == 403

    async def test_turn_on_creates_hidden_language_home(
        self, client: AsyncClient, auth_headers: dict, langs_on: dict
    ):
        await _add_section(langs_on["id"], "home", "메인 배너")
        bad = await _put(client, auth_headers, ["fr"])
        assert bad.status_code == 400
        resp = await _put(client, auth_headers, ["en", "ko"])
        assert resp.status_code == 200, resp.text
        view = resp.json()["data"]
        en = next(loc for loc in view["locales"] if loc["code"] == "en")
        assert en["is_on"] and en["home_page_id"] and not en["home_public"]
        pages = await _pages(client, auth_headers)
        assert pages["en"]["locale"] == "en" and pages["en"]["is_public"] is False
        assert pages["en"]["title"] == "Home"
        assert await _sections(langs_on["id"], "en") == ["메인 배너"]
        # 다시 켜도 하나만, 꺼도 지우지 않는다
        await _put(client, auth_headers, ["en"])
        assert await _sections(langs_on["id"], "en") == ["메인 배너"]
        off = (await _put(client, auth_headers, [])).json()["data"]
        assert [loc["code"] for loc in off["locales"] if loc["is_on"]] == ["ko"]
        assert "en" in await _pages(client, auth_headers)

    async def test_language_codes_are_reserved_addresses(
        self, client: AsyncClient, auth_headers: dict, langs_on: dict
    ):
        taken = await _create(client, auth_headers, "en")
        assert taken.status_code == 409
        assert "언어 주소" in taken.json()["error"]["message"]
        assert (await _create(client, auth_headers, "english")).status_code == 201
        # 예전부터 언어 주소를 쓰던 페이지가 있으면 그 언어는 못 켠다
        await _sql(
            "INSERT INTO pages (id, tenant_id, page_key, title, origin, show_in_menu,"
            " is_public, display_order, noindex, locale, created_at, updated_at)"
            " VALUES (gen_random_uuid(), :t, 'ja', '예전', 'CUSTOM', true, true, 9,"
            " false, 'ko', now(), now())",
            {"t": langs_on["id"]},
        )
        clash = await _put(client, auth_headers, ["ja"])
        assert clash.status_code == 409
        assert "'ja'" in clash.json()["error"]["message"]


class TestTranslations:
    async def test_language_versions_follow_the_tree(
        self, client: AsyncClient, auth_headers: dict, langs_on: dict
    ):
        about = (await _create(client, auth_headers, "about", title="소개")).json()[
            "data"
        ]
        await _add_section(langs_on["id"], "about", "인사말")
        team = (
            await _create(client, auth_headers, "team", title="팀", parent_key="about")
        ).json()["data"]
        not_on = await _translate(client, auth_headers, about["id"], "en")
        assert not_on.status_code == 400
        await _put(client, auth_headers, ["en"])
        first_parent = await _translate(client, auth_headers, team["id"], "en")
        assert first_parent.status_code == 409
        assert "소개" in first_parent.json()["error"]["message"]

        resp = await _translate(client, auth_headers, about["id"], "en")
        assert resp.status_code == 201, resp.text
        en_about = resp.json()["data"]
        assert en_about["page_key"] == "en/about"
        assert en_about["locale"] == "en" and en_about["source_page_id"] == about["id"]
        assert en_about["is_public"] is False and en_about["parent_key"] == "en"
        assert await _sections(langs_on["id"], "en/about") == ["인사말"]
        again = await _translate(client, auth_headers, about["id"], "en")
        assert again.status_code == 409
        of_translation = await _translate(client, auth_headers, en_about["id"], "en")
        assert of_translation.status_code == 400

        child = await _translate(client, auth_headers, team["id"], "en")
        assert child.status_code == 201, child.text
        assert child.json()["data"]["page_key"] == "en/about/team"

        group = await client.get(
            f"{_URL}/{en_about['id']}/translations", headers=auth_headers
        )
        assert [(g["locale"], g["is_original"]) for g in group.json()["data"]] == [
            ("ko", True),
            ("en", False),
        ]
        # 언어 버전은 요금제 페이지 수에 세지 않는다
        limits = (await _list(client, auth_headers))["limits"]
        assert limits["used"] == 2

    async def test_guards_on_language_pages(
        self, client: AsyncClient, auth_headers: dict, langs_on: dict
    ):
        await _put(client, auth_headers, ["en"])
        about = (await _create(client, auth_headers, "about")).json()["data"]
        en_about = (await _translate(client, auth_headers, about["id"], "en")).json()[
            "data"
        ]
        pages = await _pages(client, auth_headers)
        root = pages["en"]
        # 언어 홈은 지우거나 주소를 바꿀 수 없다
        assert (
            await client.delete(f"{_URL}/{root['id']}", headers=auth_headers)
        ).status_code == 409
        moved = await client.patch(
            f"{_URL}/{root['id']}", headers=auth_headers, json={"page_key": "eng"}
        )
        assert moved.status_code == 400
        # 언어 페이지는 그 언어 밖으로, 기본 언어 페이지는 언어 홈 아래로 못 간다
        out = await client.patch(
            f"{_URL}/{en_about['id']}", headers=auth_headers, json={"parent_key": ""}
        )
        assert out.status_code == 400
        into = await client.patch(
            f"{_URL}/{about['id']}", headers=auth_headers, json={"parent_key": "en"}
        )
        assert into.status_code == 400
        # 언어를 고르고 바로 만든 페이지는 그 언어 홈 아래
        direct = await _create(client, auth_headers, "news", locale="en")
        assert direct.status_code == 201, direct.text
        assert direct.json()["data"]["page_key"] == "en/news"
        not_on = await _create(client, auth_headers, "news", locale="ja")
        assert not_on.status_code == 400


class TestPublic:
    async def test_public_pages_and_locale_links(
        self, client: AsyncClient, auth_headers: dict, langs_on: dict
    ):
        await _put(client, auth_headers, ["en", "ja"])
        about = (await _create(client, auth_headers, "about")).json()["data"]
        en_about = (await _translate(client, auth_headers, about["id"], "en")).json()[
            "data"
        ]
        pages = await _pages(client, auth_headers)

        async def public() -> dict:
            resp = await client.get(f"/api/public/site/{langs_on['slug']}")
            assert resp.status_code == 200, resp.text
            return resp.json()["data"]

        # 숨김이면 언어 바꾸기도 없다
        site = await public()
        assert site["locales"] == []
        assert "en/about" not in {p["page_key"] for p in site["pages"]}

        for page_id in (pages["en"]["id"], en_about["id"]):
            resp = await client.patch(
                f"{_URL}/{page_id}", headers=auth_headers, json={"is_public": True}
            )
            assert resp.status_code == 200, resp.text
        site = await public()
        assert site["locales"] == [
            {"code": "ko", "label": "한국어", "home_key": "home"},
            {"code": "en", "label": "English", "home_key": "en"},
        ]
        shown = _by_key(site["pages"])
        assert shown["en/about"]["locale"] == "en"
        assert shown["en/about"]["source_page_id"] == about["id"]
        assert shown["about"]["id"] == about["id"]

        # 언어를 끄면 그 언어 페이지는 홈페이지에서 빠진다
        await _put(client, auth_headers, ["ja"])
        site = await public()
        assert site["locales"] == []
        assert "en/about" not in {p["page_key"] for p in site["pages"]}
