"""사이트 언어 상수 (T-284, CM-08 · G-4) — 페이지 · 공개 · 메뉴가 함께 쓴다."""

DEFAULT_LOCALE = "ko"
# 처음 고를 수 있는 언어 (G-4) — 순서 = 화면 순서
LOCALES: dict[str, str] = {
    "ko": "한국어",
    "en": "English",
    "ja": "日本語",
    "zh": "中文",
}
# 언어 홈 페이지 이름 (만들 때 처음 값, 고칠 수 있다)
HOME_TITLES: dict[str, str] = {"en": "Home", "ja": "ホーム", "zh": "首页"}
FEATURE_KEY = "SITE_LANGUAGES"


def other_locales() -> list[str]:
    return [code for code in LOCALES if code != DEFAULT_LOCALE]


def ordered(codes: list[str] | None) -> list[str]:
    """켠 언어 — 기본 언어가 늘 맨 앞, 아는 언어만, 화면 순서대로."""
    wanted = set(codes or []) | {DEFAULT_LOCALE}
    return [code for code in LOCALES if code in wanted]


def locale_of_key(page_key: str) -> str:
    """주소의 첫 단계가 언어면 그 언어 — 아니면 기본 언어."""
    first = page_key.split("/", 1)[0]
    return first if first in LOCALES and first != DEFAULT_LOCALE else DEFAULT_LOCALE
