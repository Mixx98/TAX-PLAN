// Independent snapshot: changes to a later year must not alter past records.
export const rules2025 = {
  taxYear: 2025,
  version: "2025-core.1",
  verificationStatus: "partial" as const,
  checkedAt: "2026-12-22",
  effectiveDate: "2025-01-01",
  earnedIncomeCap: 20_000_000,
  earnedIncomeBrackets: [
    { over: 0, base: 0, percent: 70 },
    { over: 5_000_000, base: 3_500_000, percent: 40 },
    { over: 15_000_000, base: 7_500_000, percent: 15 },
    { over: 45_000_000, base: 12_000_000, percent: 5 },
    { over: 100_000_000, base: 14_750_000, percent: 2 },
  ],
  sources: [
    {
      title: "국세청 · 2025년 귀속 연말정산 안내",
      url: "https://www.nts.go.kr/nts/na/ntt/selectNttInfo.do?nttSn=1347723",
      scope:
        "일반 근로소득공제 산식·2천만원 한도 확인. 전체 공제·감면 자동 적용은 미지원",
    },
  ],
};
