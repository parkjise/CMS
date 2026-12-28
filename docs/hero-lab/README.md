# 테넌트 메인 히어로 비교실

5종의 메인화면 히어로 디자인(`HERO001`~`HERO005`)을 원본 캡처와 함께 비교하고 직접 조작할 수 있습니다.

- [index.html](./index.html) 또는 통합 라이브러리 [docs/gnb-lab/index.html](../gnb-lab/index.html)의 **히어로 (5)** 탭에서 확인할 수 있습니다.
- `apps/client/templates/shared/hero/`의 [TenantHero](../../apps/client/templates/shared/hero/TenantHero.tsx)가 `HERO_BANNER` / `HERO_SLIDER` 섹션 계약을 받아 5종을 렌더링합니다.

저장소 루트에서 `node docs/hero-lab/build.cjs`를 실행하면 비교 페이지를 다시 빌드합니다.
