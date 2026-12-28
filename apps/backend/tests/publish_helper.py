"""템플릿 바꾸기 · 되돌리기 전에 고객이 발행해 둔 상태로 (T-363).

바꾸기 · 되돌리기는 발행 안 한 수정이 있으면 막힌다 (2026-12-22 사용자 결정).
테스트는 SQL 로 값을 바로 고치므로, 바꾸기 전에 발행해 둔다.
"""

from uuid import UUID

from httpx import AsyncClient

from app.services import page_version


async def publish_all(client: AsyncClient, headers: dict) -> None:
    me = (await client.get("/api/v1/auth/me", headers=headers)).json()["data"]
    await page_version.publish_isolated(UUID(str(me["tenant_id"])))
