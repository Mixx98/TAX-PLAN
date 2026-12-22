import { type Amounts, value } from "./model";
import { rules2026 } from "../rules/2026";

// Verified against the NTS general formula, not a complete 2026 settlement engine.
export function earnedIncomeDeduction(salary: number): number {
  if (!Number.isSafeInteger(salary) || salary < 0)
    throw new Error("총급여는 0 이상의 정수여야 합니다.");
  if (salary <= 5_000_000) return Math.floor(salary * 0.7);
  if (salary <= 15_000_000)
    return Math.floor(3_500_000 + (salary - 5_000_000) * 0.4);
  if (salary <= 45_000_000)
    return Math.floor(7_500_000 + (salary - 15_000_000) * 0.15);
  if (salary <= 100_000_000)
    return Math.floor(12_000_000 + (salary - 45_000_000) * 0.05);
  return Math.floor(
    Math.min(20_000_000, 14_750_000 + (salary - 100_000_000) * 0.02),
  );
}
export function reconcile(prepaid: number | null, assessed: number | null) {
  return prepaid === null || assessed === null ? null : prepaid - assessed;
}
export function calculate(a: Amounts, year: number) {
  const salary = value(a.salary);
  const deduction =
    year === rules2026.taxYear && salary !== null
      ? earnedIncomeDeduction(salary)
      : null;
  const national = reconcile(
    value(a.prepaidNational),
    value(a.assessedNational),
  );
  const local = reconcile(value(a.prepaidLocal), value(a.assessedLocal));
  return {
    deduction,
    earnedIncome:
      salary !== null && deduction !== null ? salary - deduction : null,
    national,
    local,
    total: national !== null && local !== null ? national + local : null,
    estimate: null,
    version: year === 2026 ? rules2026.version : "지원 규칙 없음",
    warnings: [
      "자동 예상세액 계산은 2026년 세법 전체 검증 전까지 제공하지 않습니다.",
      "정산 차액은 입력한 결정세액과 기납부세액의 차이입니다. 다른 공제 입력은 이 차액을 변경하지 않습니다.",
    ],
  };
}
export function analyze(a: Amounts) {
  return [
    {
      key: "income",
      title: "먼저 소득과 원천징수 자료를 확인하세요",
      detail:
        "이전 직장이 있다면 합산된 총급여와 각 세액을 확인하세요. 추가 지출 없이 계산의 출발점을 정리할 수 있어요.",
      keys: ["salary", "prepaidNational", "prepaidLocal"],
    },
    {
      key: "insurance",
      title: "사회보험 본인 부담금을 확인하세요",
      detail:
        "급여명세서의 본인 부담분을 확인하고, 회사 부담분은 포함하지 마세요.",
      keys: ["nationalPension", "health", "longTerm", "employment"],
    },
    {
      key: "care",
      title: "의료·교육 증빙 누락을 확인하세요",
      detail:
        "간소화 자료와 실제 영수증을 대조하세요. 실손보험 수령액과 공제 대상 여부는 별도 확인이 필요합니다.",
      keys: ["medical", "reimbursement", "education"],
    },
    {
      key: "pension",
      title: "연금 납입 내역부터 정리하세요",
      detail:
        "기존 납입액과 공제 대상 금액을 확인하세요. 추가 납입의 세금 효과는 검증 대기 중이며 중도 인출 제한을 고려해야 합니다.",
      keys: ["pensionSaving", "irp"],
    },
    {
      key: "housing",
      title: "주거 공제의 자격과 서류를 확인하세요",
      detail:
        "무주택·세대주·총급여·계약 조건에 따라 달라집니다. 임대차계약서와 이체 증빙을 준비하세요.",
      keys: ["rent", "housingSaving", "leaseLoan", "mortgage"],
    },
    {
      key: "donation",
      title: "기부 영수증과 감면 자격을 확인하세요",
      detail:
        "기부 유형과 거주지 제한, 잔여세액, 이월 내역을 확인하세요. 기부 의향이 없는 경우 추가 지출할 필요가 없습니다.",
      keys: [
        "donation",
        "hometown",
        "political",
        "specialDonation",
        "reduction",
      ],
    },
  ].map((item) => ({
    ...item,
    missing: item.keys.filter((k) => a[k as keyof Amounts].status === "unknown")
      .length,
  }));
}
