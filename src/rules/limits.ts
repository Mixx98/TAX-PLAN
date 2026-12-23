// Basic tax-credit eligible contribution amounts, not account deposit limits.
const pensionSource =
  "https://www.nts.go.kr/nts/cm/cntnts/cntntsView.do?cntntsId=7875&mi=2227";
const source2026 =
  "https://www.nts.go.kr/comm/nttFileDownload.do?fileKey=82e64c44b16dc190b1b013be62e93791";
const limits2025 = {
  year: 2025,
  checkedAt: "2026-12-23",
  pensionSaving: 6_000_000,
  pensionCombined: 9_000_000,
  pensionSource,
  insurance: null as number | null,
  insuranceSource: null as string | null,
};
const limits2026 = {
  year: 2026,
  checkedAt: "2026-12-23",
  pensionSaving: 6_000_000,
  pensionCombined: 9_000_000,
  pensionSource,
  insurance: 1_000_000 as number | null,
  insuranceSource: source2026 as string | null,
};
export function getLimitRules(year: number) {
  return year === 2025 ? limits2025 : year === 2026 ? limits2026 : null;
}
