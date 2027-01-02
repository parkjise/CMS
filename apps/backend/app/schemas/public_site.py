import uuid
from typing import Any, Literal

from pydantic import BaseModel, field_validator

from app.schemas.board import PublicBoardResponse
from app.schemas.popup import PublicPopupResponse
from app.schemas.seo import PublicGeo
from app.schemas.site import PublicSiteSettingsResponse


class PublicTenantResponse(BaseModel):
    id: uuid.UUID
    slug: str
    name: str
    template_type: str
    plan_type: str
    custom_domain: str | None

    model_config = {"from_attributes": True}


class PublicDomainResponse(BaseModel):
    slug: str


class PublicSiteAvailability(BaseModel):
    """홈페이지를 지금 보여 줄 수 있는지 (T-201, 기획서 10.2 #11).

    PAUSED — 구독이 끝나 잠시 닫힌 사이트. 방문자에게 404 대신 안내 화면을 보인다.
    """

    status: Literal["ACTIVE", "PAUSED"]
    name: str
    # 방문자가 직접 연락할 수 있게 — 사이트 설정에 넣은 대표 전화
    phone: str | None = None


class PublicSettingItem(BaseModel):
    field_key: str
    field_value: str | None
    value_type: str
    # 인라인 편집 툴바 '샘플 n개' 표시용 (기획서 11.8)
    is_sample: bool = False

    model_config = {"from_attributes": True}


class PublicSectionResponse(BaseModel):
    id: uuid.UUID
    section_type: str
    label: str
    display_order: int
    is_active: bool
    page_key: str = "home"
    settings: list[PublicSettingItem] = []
    # 위젯 저장 분리 (T-266, 원본 PM-04) — 디자인 · 연결 그리기 (V3-08 · V3-18)
    style: dict[str, Any] = {}
    data_source: dict[str, Any] | None = None
    schema_version: int = 1
    parent_section_id: uuid.UUID | None = None
    # 데이터 연결 결과로 채운 칸 (T-310) — 편집 모드에서 잠근다
    bound_keys: list[str] = []

    model_config = {"from_attributes": True}


class PublicSnsResponse(BaseModel):
    kakao_url: str | None
    instagram_url: str | None
    facebook_url: str | None
    youtube_url: str | None
    blog_url: str | None
    naver_url: str | None
    # 노출 위치 (T-038-A) — 홈페이지 푸터 아이콘 · 카카오톡 플로팅 버튼
    show_in_footer: bool = True
    show_floating: bool = True
    floating_position: str = "BOTTOM_RIGHT"

    model_config = {"from_attributes": True}


class PublicSeoResponse(BaseModel):
    meta_title: str | None
    meta_description: str | None
    og_image_url: str | None
    google_analytics_id: str | None
    naver_site_verification: str | None
    google_site_verification: str | None
    og_title: str | None = None
    og_description: str | None = None
    canonical_url: str | None = None
    robots: str = "index,follow"
    robots_txt: str | None = None
    keywords: list[str] = []
    # 기업 소개 · 주제 · 공식 프로필 · AI 크롤러 정책 (T-221)
    geo: PublicGeo | None = None

    model_config = {"from_attributes": True}


class PublicPageResponse(BaseModel):
    """홈페이지가 그릴 페이지 (T-239, 페이지 관리 기획서).

    템플릿 기본 페이지는 숨김 여부 · SEO 만 덮어쓰고(행이 없으면 공개),
    직접 만든 페이지는 공개된 것만 온다.
    """

    page_key: str
    title: str
    # TEMPLATE | CUSTOM
    origin: str
    parent_key: str | None = None
    show_in_menu: bool = True
    is_public: bool = True
    # 접근 권한 (T-305) — 잠긴 페이지 섹션은 sections 에 없고 page-sections 로
    access_level: str = "PUBLIC"
    seo_title: str | None = None
    seo_description: str | None = None
    og_image_url: str | None = None
    noindex: bool = False
    # 페이지 대표 주소 (T-268) — 비면 사이트 대표 주소 + 경로
    canonical_url: str | None = None
    # 언어 (T-284) — 같은 source_page_id(원문은 자기 id)끼리 hreflang
    id: uuid.UUID | None = None
    locale: str = "ko"
    source_page_id: uuid.UUID | None = None
    # 페이지 전체 움직임 (T-415) — 미리보기는 초안, 없으면 {}
    motion: dict = {}

    @field_validator("motion", mode="before")
    @classmethod
    def _motion(cls, value: object) -> object:
        # 페이지 행의 공개본(없으면 None) — 부른 쪽이 초안 · 검사한 값으로 바꾼다
        return value if isinstance(value, dict) else {}

    model_config = {"from_attributes": True}


class PublicTemplateResponse(BaseModel):
    template_type: str
    name: str
    css_variables: dict
    section_layouts: list
    # 코드형 템플릿 판별 (클라이언트 templates/registry 키) — 기획서 11.7
    code: str | None = None
    renderer: str = "theme"
    styling: str = "tailwind"
    version: str = "1.0.0"

    model_config = {"from_attributes": True}


class PublicMemberFlags(BaseModel):
    """방문자 회원 기능 (T-115) — 헤더 회원 메뉴 · /member 화면 노출."""

    enabled: bool = False
    reservations: bool = False
    social_login: bool = False


class PublicLocale(BaseModel):
    """홈페이지 언어 바꾸기 (T-284) — 언어 홈이 공개된 언어만, 기본 언어 먼저."""

    code: str
    label: str
    # 그 언어 홈 주소 — 기본 언어는 home
    home_key: str


class PublicSiteResponse(BaseModel):
    tenant: PublicTenantResponse
    sections: list[PublicSectionResponse]
    seo_settings: PublicSeoResponse | None
    sns_settings: PublicSnsResponse | None
    # 사업체 공통 정보 (T-036-A) — 푸터 · 로고 · 파비콘 · 구조화 데이터
    site_settings: PublicSiteSettingsResponse | None = None
    template: PublicTemplateResponse | None
    member: PublicMemberFlags = PublicMemberFlags()
    # 사용 중인 새 게시판 (T-140-B) — 메뉴 · /b/{게시판} 화면
    boards: list[PublicBoardResponse] = []
    # 코드형 공지 페이지가 따를 공지 게시판 (T-220) — 테마형은 boards 안에 있다
    notice_board: PublicBoardResponse | None = None
    # 페이지 (T-239) — 직접 만든 공개 페이지 · 템플릿 페이지 숨김 · 페이지별 SEO
    pages: list[PublicPageResponse] = []
    # 사이트 언어 (T-284) — 하나뿐이면 언어 바꾸기를 그리지 않는다
    locales: list[PublicLocale] = []
    # 이전 주소 → 지금 주소 (T-242) — 홈페이지가 301 로 보낸다
    page_redirects: dict[str, str] = {}
    # 홈페이지 팝업 (T-299) — 켜져 있고 끝나지 않은 것, 시작 시각은 홈페이지가 거른다
    popups: list[PublicPopupResponse] = []
