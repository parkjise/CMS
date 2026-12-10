"""코드형 템플릿 사업체 섹션 정리 — Phase 28 T-307 배포 때 한 번 (관리자 기획서 11.12).

python scripts/fill_code_sections.py

예전 홈페이지는 코드형 기본 페이지를 템플릿 자리 순서로 그리며 비어 있는 자리 · 칸을
샘플로 채웠다. 이제 사업체 섹션을 관리자 순서대로만 그리므로, 그 모양 그대로 섹션 ·
칸 · 순서를 만들어 둔다 (화면은 그대로). **배포 때 한 번만** — 고객이 블록을
지운 뒤 다시 돌리면 그 자리가 샘플로 되살아난다.
"""

import asyncio

from sqlalchemy import select

from app.db.session import AsyncSessionLocal, set_rls_context, set_super_admin_context
from app.models.template import Template, TenantTemplateOverride
from app.services import code_layout


async def main() -> int:
    async with AsyncSessionLocal() as db:
        await set_super_admin_context(db)
        tenant_ids = (
            (
                await db.execute(
                    select(TenantTemplateOverride.tenant_id)
                    .join(Template, Template.id == TenantTemplateOverride.template_id)
                    .where(Template.renderer == "code")
                )
            )
            .scalars()
            .all()
        )
    for tenant_id in tenant_ids:
        async with AsyncSessionLocal() as db:
            await set_rls_context(db, tenant_id)
            result = await code_layout.fill_tenant(db, tenant_id)
        print(tenant_id, result)
    print(f"코드형 사업체 {len(tenant_ids)}곳 정리했습니다.")
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(main()))
