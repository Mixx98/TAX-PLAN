# 의존성과 라이선스

설치 버전과 integrity는 `package-lock.json`에 기록합니다. 라이선스는 설치 패키지 metadata 기준이며 자체 소스 코드의 라이선스는 별도 지정이 필요합니다.

| 라이브러리 | 목적 | 라이선스 |
|---|---|---|
| React / React DOM | UI | MIT |
| Vite / TypeScript / Tailwind CSS | 빌드·타입·스타일 | MIT / Apache-2.0 / MIT |
| Lucide React | 아이콘 | ISC |
| Recharts | 소비 차트 | MIT |
| idb / Zod | 저장·데이터 검증 | ISC / MIT |
| PDF.js (pdfjs-dist) | PDF 텍스트 추출 | Apache-2.0 |
| SheetJS CE | Excel 읽기/쓰기 | Apache-2.0 |
| Sharp | 개발 시 아이콘 생성 | Apache-2.0 |
| Vitest / fake-indexeddb | 합성 데이터 검사 | MIT / Apache-2.0 |

원본 상표를 복제하지 않고 자체 SVG 로고를 작성했습니다. 별도 웹폰트 파일을 포함하지 않았으며 시스템 한국어 글꼴을 사용합니다.

초기 설치에서 발견된 PDF.js·Sharp·Vitest 및 전이 의존성 advisory는 해당 패키지 업데이트로 해소했습니다. 검사 시점과 최종 결과는 PROGRESS.md에 기록합니다. `npm audit`는 알려진 advisory 검사이며 모든 취약점이나 라이선스를 보증하지 않습니다. SheetJS CDN 패키지는 npm advisory 검사 범위가 제한될 수 있습니다.
