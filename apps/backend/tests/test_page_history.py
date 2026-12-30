"""버전 비교 · 롤백 · 발행 전 검사 (T-276, 계획서 v2.0 V3-12 · 원본 PM-06 ②)."""

import json
import uuid

from httpx import AsyncClient

from app.services import page_check
from app.services.page_version import diff_layouts
from tests.test_pages import (
    _URL,
    PUBLISH,
    _add_section,
    _create,
    _page_with_section,
    _public_title,
    _save_title,
    _sql,
    pages_on,  # noqa: F401 (픽스처)
)
from tests.test_rls import tenant_b, tenant_b_headers  # noqa: F401 (픽스처)
from tests.test_tenant_viewer import viewer_headers  # noqa: F401 (픽스처)


async def _add(
    tenant_id: str,
    page_key: str,
    section_type: str,
    settings: dict[str, str],
    *,
    label: str = "섹션",
    order: int = 5,
    active: bool = True,
) -> str:
    sid = str(uuid.uuid4())
    await _sql(
        "INSERT INTO sections (id, tenant_id, section_type, label, display_order,"
        " is_active, page_key, created_at, updated_at)"
        " VALUES (:id, :t, :type, :l, :o, :a, :p, now(), now())",
        {
            "id": sid,
            "t": tenant_id,
            "type": section_type,
            "l": label,
            "o": order,
            "a": active,
            "p": page_key,
        },
    )
    for key, value in settings.items():
        await _sql(
            "INSERT INTO section_settings (id, tenant_id, section_id, field_key,"
            " field_value, value_type, is_sample, created_at, updated_at)"
            " VALUES (gen_random_uuid(), :t, :s, :k, :v, 'STRING', false,"
            " now(), now())",
            {"t": tenant_id, "s": sid, "k": key, "v": value},
        )
    return sid


async def _publish(client: AsyncClient, headers: dict, key: str = "about"):
    return await client.post(PUBLISH, headers=headers, json={"page_keys": [key]})


async def _check(client: AsyncClient, headers: dict, page_id: str) -> dict:
    resp = await client.post(f"{_URL}/{page_id}/publish-check", headers=headers)
    assert resp.status_code == 200, resp.text
    return resp.json()["data"]


def _codes(issues: list[dict]) -> list[str]:
    return [i["code"] for i in issues]


# ── 버전 목록 · 비교 ─────────────────────────────────────────────────────


class TestVersions:
    async def test_list_marks_published_and_draft(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,  # noqa: F811
        tenant_b_headers: dict,  # noqa: F811
    ):
        page, sid = await _page_with_section(client, auth_headers, pages_on["id"])
        await _save_title(client, auth_headers, sid, "두 번째")
        await _publish(client, auth_headers)
        url = f"{_URL}/{page['id']}/versions"

        data = (await client.get(url, headers=auth_headers)).json()["data"]
        assert [v["version"] for v in data["versions"]] == [2, 1]
        assert data["published_version"] == 2
        assert data["draft_version"] == 2
        assert data["versions"][0]["source"] == "publish"
        assert data["versions"][0]["author_email"]
        assert data["versions"][0]["section_count"] == 1

        # 초안을 바꾸면 초안과 같은 버전이 없다
        await _save_title(client, auth_headers, sid, "세 번째 초안")
        data = (await client.get(url, headers=auth_headers)).json()["data"]
        assert data["draft_version"] is None
        assert data["published_version"] == 2

        assert (await client.get(url, headers=tenant_b_headers)).status_code == 404

    async def test_diff_section_and_field_level(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,  # noqa: F811
    ):
        page, sid = await _page_with_section(client, auth_headers, pages_on["id"])
        await _save_title(client, auth_headers, sid, "바뀐 제목")
        added = await _add_section(pages_on["id"], "about", "새 섹션")
        base = f"{_URL}/{page['id']}/versions"

        resp = await client.get(f"{base}/1/diff/draft", headers=auth_headers)
        assert resp.status_code == 200, resp.text
        data = resp.json()["data"]
        assert (data["base"], data["target"]) == ("1", "draft")
        by_id = {s["id"]: s for s in data["sections"]}
        assert by_id[added]["change"] == "added"
        changed = by_id[sid]
        assert changed["change"] == "changed"
        assert changed["fields"] == [
            {"field_key": "main_title", "before": "안녕하세요", "after": "바뀐 제목"}
        ]
        assert data["summary"] == {
            "added": 1,
            "removed": 0,
            "changed": 1,
            "unchanged": 0,
        }

        # 반대로 보면 지운 섹션
        back = (await client.get(f"{base}/draft/diff/1", headers=auth_headers)).json()[
            "data"
        ]
        assert {s["id"]: s["change"] for s in back["sections"]}[added] == "removed"

        assert (
            await client.get(f"{base}/9/diff/draft", headers=auth_headers)
        ).status_code == 404
        bad = await client.get(f"{base}/abc/diff/draft", headers=auth_headers)
        assert bad.status_code == 400


class TestDiffUnit:
    def _s(self, sid: str, order: int, **kw) -> dict:
        return {
            "id": sid,
            "label": kw.get("label", sid),
            "section_type": "TEXT",
            "display_order": order,
            "is_active": kw.get("active", True),
            "style": kw.get("style", {}),
            "parent_section_id": None,
            "settings": [
                {"field_key": k, "field_value": v} for k, v in kw.get("f", {}).items()
            ],
        }

    def test_removing_front_section_does_not_mark_others_moved(self):
        before = [self._s("a", 1), self._s("b", 2), self._s("c", 3)]
        after = [self._s("b", 1), self._s("c", 2)]
        result = diff_layouts(before, after)
        assert [(s["id"], s["change"]) for s in result["sections"]] == [
            ("a", "removed")
        ]
        assert result["summary"]["unchanged"] == 2

    def test_order_visibility_style_and_label(self):
        before = [self._s("a", 1), self._s("b", 2)]
        after = [
            self._s("b", 1, active=False),
            self._s("a", 2, style={"pc": {"paddingTop": 10}}, label="새 이름"),
        ]
        by_id = {s["id"]: s for s in diff_layouts(before, after)["sections"]}
        assert by_id["a"]["moved"] and by_id["b"]["moved"]
        assert by_id["b"]["visibility"] == "hidden"
        assert by_id["a"]["style_changed"]
        assert by_id["a"]["renamed"] == {"before": "a", "after": "새 이름"}

    def test_long_values_are_clipped(self):
        long = "가" * 3000
        before = [self._s("a", 1, f={"body": "짧음"})]
        after = [self._s("a", 1, f={"body": long})]
        field = diff_layouts(before, after)["sections"][0]["fields"][0]
        assert len(field["after"]) == 2001


# ── 롤백 ─────────────────────────────────────────────────────────────────


class TestRollback:
    async def test_rollback_publishes_and_keeps_draft_backup(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,  # noqa: F811
    ):
        slug = pages_on["slug"]
        page, sid = await _page_with_section(client, auth_headers, pages_on["id"])
        await _save_title(client, auth_headers, sid, "두 번째")
        extra = await _add_section(pages_on["id"], "about", "버전 2 섹션")
        await _publish(client, auth_headers)
        # 발행하지 않은 초안 변경 — 되돌리기 전에 보관된다
        await _save_title(client, auth_headers, sid, "발행 안 한 초안")

        resp = await client.post(
            f"{_URL}/{page['id']}/rollback",
            headers=auth_headers,
            json={"version": 1},
        )
        assert resp.status_code == 200, resp.text
        result = resp.json()["data"]
        assert result["errors"] == []
        assert result["backup_version"] == 3
        assert result["published_version"] == 4
        assert await _public_title(client, slug, sid) == "안녕하세요"

        # 버전 2 에만 있던 섹션은 초안에서 빠졌다(소프트 삭제)
        rows = await _sql(
            "SELECT deleted_at IS NOT NULL FROM sections WHERE id = :id",
            {"id": extra},
        )
        assert rows[0][0] is True

        versions = (
            await client.get(f"{_URL}/{page['id']}/versions", headers=auth_headers)
        ).json()["data"]
        sources = {v["version"]: v["source"] for v in versions["versions"]}
        assert sources[3] == "backup"
        assert sources[4] == "rollback"
        assert versions["published_version"] == 4
        assert versions["draft_version"] == 4
        # 보관 버전과 비교하면 잃은 초안을 볼 수 있다
        diff = (
            await client.get(
                f"{_URL}/{page['id']}/versions/3/diff/draft", headers=auth_headers
            )
        ).json()["data"]
        fields = {
            s["id"]: s["fields"] for s in diff["sections"] if s["change"] == "changed"
        }
        assert fields[sid][0]["before"] == "발행 안 한 초안"

        history = (
            await client.get(f"{_URL}/{page['id']}/publications", headers=auth_headers)
        ).json()["data"]
        assert history[0]["version"] == 4
        assert history[0]["memo"] == "버전 1(으)로 되돌리기"

    async def test_rollback_restores_deleted_section(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,  # noqa: F811
    ):
        page, sid = await _page_with_section(client, auth_headers, pages_on["id"])
        await _sql("UPDATE sections SET deleted_at = now() WHERE id = :id", {"id": sid})
        await _publish(client, auth_headers)
        assert await _public_title(client, pages_on["slug"], sid) is None

        resp = await client.post(
            f"{_URL}/{page['id']}/rollback",
            headers=auth_headers,
            json={"version": 1},
        )
        assert resp.status_code == 200, resp.text
        assert await _public_title(client, pages_on["slug"], sid) == "안녕하세요"

    async def test_rollback_draft_only(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,  # noqa: F811
    ):
        slug = pages_on["slug"]
        page, sid = await _page_with_section(client, auth_headers, pages_on["id"])
        await _save_title(client, auth_headers, sid, "두 번째")
        await _publish(client, auth_headers)

        resp = await client.post(
            f"{_URL}/{page['id']}/rollback",
            headers=auth_headers,
            json={"version": 1, "publish": False},
        )
        data = resp.json()["data"]
        assert data["published_version"] is None
        assert data["backup_version"] is None
        # 공개 화면은 그대로, 초안만 버전 1
        assert await _public_title(client, slug, sid) == "두 번째"
        listed = (await client.get(_URL, headers=auth_headers)).json()["data"]["pages"]
        assert next(p for p in listed if p["page_key"] == "about")[
            "publish_status"
        ] == ("changed")
        versions = (
            await client.get(f"{_URL}/{page['id']}/versions", headers=auth_headers)
        ).json()["data"]
        assert versions["draft_version"] == 1

    async def test_rollback_with_check_errors_stops_at_draft(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,  # noqa: F811
    ):
        """그 버전에 발행 전 검사 오류가 있으면 초안까지만 되돌린다"""
        page, sid = await _page_with_section(client, auth_headers, pages_on["id"])
        hero = str(uuid.uuid4())
        layout = [
            {
                "id": hero,
                "section_type": "HERO_BANNER",
                "label": "제목 없는 배너",
                "display_order": 1,
                "is_active": True,
                "page_key": "about",
                "block_id": None,
                "style": {},
                "data_source": None,
                "schema_version": 1,
                "parent_section_id": None,
                "settings": [],
            }
        ]
        await _sql(
            "INSERT INTO page_versions (id, tenant_id, page_key, version, layout,"
            " source, created_at, updated_at) VALUES (gen_random_uuid(), :t,"
            " 'about', 2, CAST(:l AS jsonb), 'publish', now(), now())",
            {"t": pages_on["id"], "l": json.dumps(layout)},
        )
        resp = await client.post(
            f"{_URL}/{page['id']}/rollback",
            headers=auth_headers,
            json={"version": 2},
        )
        assert resp.status_code == 200, resp.text
        data = resp.json()["data"]
        assert data["published_version"] is None
        assert _codes(data["errors"]) == ["REQUIRED_EMPTY"]
        assert data["errors"][0]["section_id"] == hero
        # 공개 화면은 그대로 (버전 1)
        assert await _public_title(client, pages_on["slug"], sid) == "안녕하세요"

    async def test_rollback_errors(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,  # noqa: F811
        tenant_b_headers: dict,  # noqa: F811
        viewer_headers: dict,  # noqa: F811
    ):
        page, _ = await _page_with_section(client, auth_headers, pages_on["id"])
        url = f"{_URL}/{page['id']}/rollback"
        missing = await client.post(url, headers=auth_headers, json={"version": 7})
        assert missing.status_code == 404
        zero = await client.post(url, headers=auth_headers, json={"version": 0})
        assert zero.status_code in (400, 422)
        other = await client.post(url, headers=tenant_b_headers, json={"version": 1})
        assert other.status_code == 404
        viewer = await client.post(url, headers=viewer_headers, json={"version": 1})
        assert viewer.status_code == 403


# ── 발행 전 검사 ──────────────────────────────────────────────────────────


class TestPublishCheck:
    async def test_errors_block_publish(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,  # noqa: F811
    ):
        page, sid = await _page_with_section(client, auth_headers, pages_on["id"])
        tid = pages_on["id"]
        hero = await _add(
            tid, "about", "HERO_BANNER", {"sub_copy": "부제"}, label="배너"
        )
        await _add(tid, "about", "CTA", {"main_title": "문의", "cta_text": "버튼"})
        await _add(tid, "about", "TEXT", {"section_title": "", "body": "<p></p>"})
        await _add(tid, "about", "CONTENT_LIST", {"content_type": str(uuid.uuid4())})
        # 숨긴 섹션은 보지 않는다
        await _add(tid, "about", "HERO_BANNER", {}, active=False)

        data = await _check(client, auth_headers, page["id"])
        assert sorted(_codes(data["errors"])) == sorted(
            ["REQUIRED_EMPTY", "LINK_URL_EMPTY", "REQUIRED_EMPTY", "REF_DELETED"]
        )
        first = next(e for e in data["errors"] if e["section_id"] == hero)
        assert first["section_label"] == "배너"
        assert first["field_key"] == "main_title"

        await _save_title(client, auth_headers, sid, "고친 제목")
        resp = await _publish(client, auth_headers)
        assert resp.status_code == 400
        error = resp.json()["error"]
        assert error["code"] == "VALIDATION_ERROR"
        assert error["message"].startswith("발행 전 검사에서 고칠 곳이 나왔어요.")
        assert len(error["details"]) == 4
        # 막혔으니 공개 화면은 그대로
        assert await _public_title(client, pages_on["slug"], sid) == "안녕하세요"

    async def test_warnings_do_not_block(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,  # noqa: F811
    ):
        tid, slug = pages_on["id"], pages_on["slug"]
        page, _ = await _page_with_section(client, auth_headers, tid)
        trashed = (await _create(client, auth_headers, "old-page")).json()["data"]
        await client.delete(f"{_URL}/{trashed['id']}", headers=auth_headers)
        await _create(client, auth_headers, "secret", is_public=False)
        await _add(tid, "about", "CONTENT_LIST", {"section_title": "목록"})
        cards = [
            {"title": "카드", "image_url": "https://x.test/a.jpg", "link_url": "/nope"},
            {"title": "카드2", "image_url": "", "link_url": f"/{slug}/about"},
        ]
        await _add(
            tid,
            "about",
            "CARD_GRID",
            {"section_title": "카드", "cards": json.dumps(cards)},
        )
        await _add(
            tid,
            "about",
            "TEXT",
            {
                "section_title": "링크",
                "body": '<p><a href="/old-page">옛</a> <a href="/secret">비공개</a>'
                ' <a href="/b/notice">게시판</a> <a href="https://e.test">밖</a>'
                ' <a href="/templates/x/icon.svg">파일</a></p>',
            },
        )
        await _add(
            tid,
            "about",
            "INTRO",
            {"image_url": "https://x.test/b.jpg", "image_alt": " "},
        )

        data = await _check(client, auth_headers, page["id"])
        assert data["errors"] == []
        assert sorted(_codes(data["warnings"])) == sorted(
            [
                "REF_NOT_SET",
                "LINK_BROKEN",
                "ALT_MISSING",
                "LINK_TRASHED",
                "LINK_PRIVATE",
                "ALT_MISSING",
            ]
        )
        resp = await _publish(client, auth_headers)
        assert resp.status_code == 200, resp.text

    async def test_element_link_warnings(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,  # noqa: F811
    ):
        """요소 링크 (T-417) — 지운 · 비공개 · 없는 페이지, 없는 섹션 · 게시글은 경고"""
        tid = pages_on["id"]
        page, sid = await _page_with_section(client, auth_headers, tid)
        trashed = (await _create(client, auth_headers, "old-page")).json()["data"]
        await client.delete(f"{_URL}/{trashed['id']}", headers=auth_headers)
        await _create(client, auth_headers, "secret", is_public=False)
        board_id, post_id, hidden_post = (str(uuid.uuid4()) for _ in range(3))
        await _sql(
            "INSERT INTO boards (id, tenant_id, name, slug, board_type, status,"
            " settings) VALUES (:id, :t, '소식', 'news', 'LIST', 'ACTIVE', '{}')",
            {"id": board_id, "t": tid},
        )
        for pid, status in ((post_id, "PUBLISHED"), (hidden_post, "DRAFT")):
            await _sql(
                "INSERT INTO board_posts (id, tenant_id, board_id, title, body,"
                " status, is_pinned, custom_data) VALUES (:id, :t, :b, '글', '[]',"
                " :st, false, '{}')",
                {"id": pid, "t": tid, "b": board_id, "st": status},
            )
        links = {
            "a": {"kind": "page", "page": "old-page"},
            "b": {"kind": "page", "page": "secret"},
            "c": {"kind": "page", "page": "nope"},
            "d": {"kind": "page", "page": "about"},
            "e": {"kind": "page", "page": "home"},
            "f": {"kind": "anchor", "section": sid},
            "g": {"kind": "anchor", "section": str(uuid.uuid4())},
            "h": {"kind": "post", "board": "news", "post": post_id},
            "i": {"kind": "post", "board": "news", "post": hidden_post},
            "j": {"kind": "url", "url": "https://e.test", "newTab": True},
            "k": {"kind": "tel"},
            "l": {"kind": "consult"},
        }
        resp = await client.put(
            f"/api/v1/sections/{sid}/style",
            headers=auth_headers,
            json={"style": {"link": links}},
        )
        assert resp.status_code == 200, resp.text
        data = await _check(client, auth_headers, page["id"])
        assert data["errors"] == []
        found = {i["field_key"]: i["code"] for i in data["warnings"]}
        assert found == {
            "a": "LINK_TRASHED",
            "b": "LINK_PRIVATE",
            "c": "LINK_BROKEN",
            "g": "LINK_BROKEN",
            "i": "LINK_BROKEN",
        }
        # 경고라 공개는 된다
        assert (await _publish(client, auth_headers)).status_code == 200

    async def test_url_field_link_values(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,  # noqa: F811
    ):
        """주소 칸의 page: · post: · #section- (T-417b) — 요소 링크와 같게 검사"""
        tid = pages_on["id"]
        page, sid = await _page_with_section(client, auth_headers, tid)
        gone = str(uuid.uuid4())
        await _add(tid, "about", "CTA", {"main_title": "가", "button_url": "page:nope"})
        await _add(
            tid, "about", "CTA", {"main_title": "나", "button_url": "page:about"}
        )
        await _add(
            tid, "about", "CTA", {"main_title": "다", "button_url": f"#section-{sid}"}
        )
        await _add(
            tid, "about", "CTA", {"main_title": "라", "button_url": f"#section-{gone}"}
        )
        await _add(
            tid,
            "about",
            "CTA",
            {"main_title": "마", "button_url": f"post:news:{uuid.uuid4()}"},
        )
        await _add(tid, "about", "CTA", {"main_title": "바", "button_url": "#consult"})
        data = await _check(client, auth_headers, page["id"])
        assert sorted(_codes(data["warnings"])) == ["LINK_BROKEN"] * 3

    async def test_check_access(
        self,
        client: AsyncClient,
        auth_headers: dict,
        pages_on: dict,  # noqa: F811
        tenant_b_headers: dict,  # noqa: F811
    ):
        page, _ = await _page_with_section(client, auth_headers, pages_on["id"])
        url = f"{_URL}/{page['id']}/publish-check"
        assert (await client.post(url)).status_code == 401
        assert (await client.post(url, headers=tenant_b_headers)).status_code == 404
        data = await _check(client, auth_headers, page["id"])
        assert data == {"errors": [], "warnings": []}


class TestLinkRules:
    def _site(self) -> page_check._Site:
        site = page_check._Site()
        site.slug = "shop"
        site.live = {"about", "about/team"}
        site.trashed = {"gone"}
        site.private = set()
        site.redirects = {"old-about"}
        return site

    def test_link_problem(self):
        site = self._site()
        ok = [
            "/",
            "/shop",
            "/shop/about",
            "/about/team#x",
            "/old-about",
            "/login",
            "/shop/b/free",
            "/home",
            "/uploads/a.png",
            "//cdn.test/x",
            "https://x.test/nope",
            "tel:010",
        ]
        for url in ok:
            assert site.link_problem(url) is None, url
        assert site.link_problem("/gone")[0] == page_check.CODE_LINK_TRASHED
        assert site.link_problem("/shop/nope?a=1")[0] == page_check.CODE_LINK_BROKEN

    def test_link_keys_skip_media(self):
        assert page_check._links("cta_url", "/x") == ["/x"]
        assert page_check._links("bg_image_url", "/x") == []
        assert page_check._links("video_url", "/x") == []
        items = json.dumps([{"icon_url": "/i", "link_url": "/l"}])
        assert page_check._links("cards", items) == ["/l"]
