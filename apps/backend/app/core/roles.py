"""사업체 계정 역할 (T-286, 원본 CM-07 · G-3).

- 관리자 TENANT_ADMIN: 모두 (설정 · 결제 · 팀원 · 승인 흐름 포함)
- 발행자 TENANT_PUBLISHER: 콘텐츠 · 페이지 작성 + 발행
- 검토자 TENANT_REVIEWER: 콘텐츠 · 페이지 작성 + 검토(V3-23)
- 작성자 TENANT_EDITOR: 콘텐츠 · 페이지 작성
- 보기 전용 TENANT_VIEWER: 조회만 (T-130)

승인 흐름을 끄면(기본, 1인 운영) 작성할 수 있는 역할은 바로 발행도 한다.
켜면 발행은 발행자 · 관리자만.
"""

ADMIN = "TENANT_ADMIN"
PUBLISHER = "TENANT_PUBLISHER"
REVIEWER = "TENANT_REVIEWER"
EDITOR = "TENANT_EDITOR"
VIEWER = "TENANT_VIEWER"

# 관리자가 팀원에게 줄 수 있는 역할 — 화면 순서
TEAM_ROLES: dict[str, str] = {
    ADMIN: "관리자",
    PUBLISHER: "발행자",
    REVIEWER: "검토자",
    EDITOR: "작성자",
    VIEWER: "보기 전용",
}
# 콘텐츠 · 페이지만 다루는 역할 — 설정 · 결제 · 팀원은 못 바꾼다
CONTENT_ROLES = frozenset({PUBLISHER, REVIEWER, EDITOR})


def is_admin(role: str | None) -> bool:
    return role == ADMIN


def can_publish(role: str | None, approval_flow: bool) -> bool:
    """발행 · 발행 취소 · 공개 저장 — 승인 흐름을 켜면 발행자 · 관리자만."""
    if role == ADMIN:
        return True
    if role in CONTENT_ROLES:
        return role == PUBLISHER or not approval_flow
    return False


def can_review(role: str | None) -> bool:
    return role in (ADMIN, PUBLISHER, REVIEWER)
