export const rules2026 = {
  taxYear: 2026,
  version: "2026-core.1",
  verificationStatus: "partial" as const,
  checkedAt: "2026-12-22",
  effectiveDate: "2026-01-01",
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
      title: "소득세법 제47조 · 근로소득공제 (2026.1.1 시행)",
      url: "https://www.law.go.kr/lsLinkProc.do?chrClsCd=010202&joNo=004700000&lsId=001565&mode=2",
      scope:
        "근로소득공제·2천만원 한도 확인. 개정일 2019.12.31 이후 해당 조항 유지 확인",
    },
    {
      title: "국세청 · 연말정산 종합 안내 및 2026년 자료",
      url: "https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=238938&mi=6645",
      scope:
        "전체 공제·감면·자격·단수 처리는 구현 및 검증 대기. 자동 예상 환급액 미지원",
    },
  ],
};
