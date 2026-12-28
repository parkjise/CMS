# 테넌트 인사말 비교실

목록이나 전체 화면에서 **커스텀**을 선택하면 가상 브랜드명, 키커, 제목, 리드 문장, 본문, 서명자, 필기 서명, 모노그램, 버튼 문구·링크, 대표 이미지, 배경색·글자색·강조색·글자 크기·모서리·이미지 비율을 실시간으로 바꿀 수 있다. 대표 이미지는 300KB 이하 PNG, JPG, WebP를 지원한다. **저장**은 이 브라우저의 `localStorage`에서 해당 고유 ID(`GREETING001`~`GREETING005`)에만 적용된다. 처음 상태로 돌아가려면 **기본값으로 초기화**를 누른 뒤 저장한다.

브라우저에서 [index.html](./index.html)을 열면 5종이 한 페이지에 나온다. PC(1440px)·태블릿(768px)·모바일(390px) 너비 전환과 전체 화면 조작, 이전·다음 이동, Esc 닫기, 스크롤·포커스 복원을 지원한다. 태블릿(768px) 별도 원본 캡처가 없는 항목은 PC 캡처를 기준으로 표시한다.

목록의 **삭제**를 누르고 확인하면 현재 브라우저의 이 파일에서 해당 항목을 숨긴다. **삭제 목록**에서 개별 또는 전체 복원할 수 있으며, CMS 데이터·소스·원본 캡처는 바뀌지 않는다.

## CMS 공용 컴포넌트 적용

`apps/client/templates/shared/greeting/`에 공용 렌더러가 있다.

- [TenantGreeting](../../apps/client/templates/shared/greeting/TenantGreeting.tsx): `CodeSectionProps`를 받아 `resolveGreeting`으로 테넌트 설정, `siteInfo.brand_name`, `previewQuery`, `onCustomDomain`, `editable` 인라인 편집을 연결한다.
- [Greeting](../../apps/client/templates/shared/greeting/Greeting.tsx): `ClinicGreeting`, `EditorialSplitGreeting`, `ArchitecturalLeadGreeting`, `CondensedDisplayGreeting`, `DarkOffsetGreeting` 5종을 독립 내보내기한다.

```tsx
import { TenantGreeting } from '@/templates/shared/greeting/TenantGreeting'

<TenantGreeting
  section={section}
  tenantSlug={tenantSlug}
  siteInfo={siteInfo}
  editable={editable}
  variant="GREETING001"
/>
```

저장소 루트에서 `node docs/greeting-lab/build.cjs`를 실행하면 비교 페이지를 다시 번들링한다.
