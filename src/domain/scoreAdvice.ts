import {
  benefitScore,
  settlementKeys,
  cardKeys,
  donationKeys,
  type BenefitScore,
} from "./benefits";
import { coverageItems, coverageGroups, coverageState } from "./coverage";
import { type BenefitId } from "./benefitIds";
import {
  type Amounts,
  type BenefitChecks,
  type FieldKey,
  fields,
  value,
} from "./model";
export type AdviceAction =
  | { type: "field"; field: FieldKey }
  | {
      type: "tab";
      tab: "cards" | "accounts" | "donations";
      anchor?: "pension" | "insurance";
    }
  | { type: "coverage"; id: BenefitId };
export type ScoreAdvice = {
  id: string;
  title: string;
  reason: string;
  priority: number;
  action: AdviceAction;
  button: string;
  criterion: string;
};
export function scoreAdvice(
  a: Amounts,
  year: number,
  checks: BenefitChecks,
  score: BenefitScore = benefitScore(a, year, checks),
) {
  const result: ScoreAdvice[] = [];
  const verified = new Set(score.verifiedKeys);
  const missing = (keys: FieldKey[]) => keys.filter((k) => !verified.has(k));
  const label = (k: FieldKey) => fields.find(([key]) => key === k)![1];
  if (!verified.has("salary") || (value(a.salary) ?? 0) <= 0)
    result.push({
      id: "salary",
      title: "실제 총급여부터 확인해 주세요",
      reason:
        "총급여가 비어 있거나 0원이라 여러 공제의 소득 기준을 확인하기 어려워요. 회사 영수증의 비과세 제외·이전 직장 합산 금액을 확인하세요.",
      priority: 10,
      action: { type: "field", field: "salary" },
      button: "총급여 확인",
      criterion: "급여·정산 자료",
    });
  const withholding = missing(["prepaidNational", "prepaidLocal"]);
  if (withholding.length)
    result.push({
      id: "withholding",
      title: "이미 낸 세금을 확인해 주세요",
      reason: `${withholding.map(label).join("·")}이 확인되지 않았어요. 실제 원천징수영수증이나 급여 공제 내역을 확인하면 정산 차액을 비교할 수 있어요.`,
      priority: 20,
      action: { type: "field", field: withholding[0] },
      button: "기납부세액 확인",
      criterion: "급여·정산 자료",
    });
  if ((value(a.medical) ?? 0) > 0 && !verified.has("reimbursement"))
    result.push({
      id: "medical-reimbursement",
      title: "의료비와 실손보험금을 함께 확인해 주세요",
      reason:
        "의료비는 입력됐지만 실손보험 수령액이 확인되지 않았어요. 보전받은 비용은 의료비 공제에서 제외하므로, 지급 내역과 의료비 귀속연도를 확인하세요.",
      priority: 15,
      action: { type: "field", field: "reimbursement" },
      button: "실손보험금 확인",
      criterion: "공제 금액 자료",
    });
  const remaining = missing(
    fields.map(([k]) => k).filter((k) => !settlementKeys.includes(k)),
  ).filter(
    (k) =>
      !result.some((r) => r.action.type === "field" && r.action.field === k),
  );
  if (remaining.length)
    result.push({
      id: "deduction-data",
      title: `공제 금액 ${remaining.length}개를 더 확인해 주세요`,
      reason: `${remaining.slice(0, 3).map(label).join("·")}${remaining.length > 3 ? " 등의 금액" : ""}이 아직 확인되지 않았어요. 이미 낸 비용의 자료를 먼저 찾고, 실제 지출이 없으면 0원이나 해당 없음으로 정리하세요.`,
      priority: 40,
      action: { type: "field", field: remaining[0] },
      button: "미확인 금액 확인",
      criterion: "공제 금액 자료",
    });
  const conditions: {
    id: string;
    label: string;
    keys: FieldKey[];
    tab: "cards" | "accounts" | "donations";
    anchor?: "pension" | "insurance";
    reason: string;
  }[] = [
    {
      id: "card-conditions",
      label: "카드·문화·교통 공제 조건",
      keys: cardKeys,
      tab: "cards",
      reason:
        "금액은 있어도 총급여 기준, 자녀 수·문화비 결제수단, 근로기간·제외 지출·중복 조건을 더 확인해야 해요. 낮은 사용률 때문에 추가 소비를 할 필요는 없어요.",
    },
    {
      id: "pension-conditions",
      label: "연금계좌 납입 조건",
      keys: ["pensionSaving", "irp"],
      tab: "accounts",
      reason:
        "본인 납입액인지, DC 자기부담금·ISA 전환 등 추가 항목이 있는지 확인하세요. 납입액이 없다면 해당 없음으로 정리할 수 있어요. 추가 가입이나 납입을 요구하는 추천은 아니에요.",
    },
    {
      id: "donation-conditions",
      label: "기부금 유형과 적용 조건",
      keys: donationKeys,
      tab: "donations",
      reason:
        "기부 유형·본인 귀속·특례/이월과 공제 범위를 확인하세요. 일반기부 유형이 섞인 경우 세부 자료가 필요해요. 기부를 늘리는 대신 이미 낸 영수증을 먼저 확인하세요.",
    },
    {
      id: "insurance-conditions",
      label: "보장성보험 공제 조건",
      keys: ["insurance"],
      tab: "accounts",
      reason:
        "피보험자 자격과 근로기간 납입액, 장애인전용 보험 구분을 확인하세요. 보험이 없다면 해당 없음으로 정리할 수 있어요.",
    },
  ];
  for (const c of conditions) {
    const criterion = score.criteria.find((i) => i.id === c.id);
    if (
      !criterion ||
      criterion.checks.every((check) => check.done) ||
      missing(c.keys).length
    )
      continue;
    result.push({
      id: c.id,
      title: `${c.label}을 확인해 주세요`,
      reason: `아직 확인할 기준: ${criterion.checks
        .filter((check) => !check.done)
        .map((check) => check.label)
        .join(" · ")}. ${c.reason}`,
      priority: c.keys.some((k) => (value(a[k]) ?? 0) > 0) ? 25 : 60,
      action: {
        type: "tab",
        tab: c.tab,
        ...(c.tab === "accounts"
          ? {
              anchor:
                c.id === "insurance-conditions"
                  ? ("insurance" as const)
                  : ("pension" as const),
            }
          : {}),
      },
      button: "적용 조건 확인",
      criterion: criterion.label,
    });
  }
  for (const group of coverageGroups) {
    const candidates = coverageItems
      .filter((i) => i.group === group)
      .filter((i) => {
        const state = coverageState(i, a, checks);
        return (
          !state.complete && !state.missing.length && !state.skipped.length
        );
      })
      .sort((x, y) => {
        const rank = (item: typeof x) =>
          item.keys.some((k) => k !== "salary" && (value(a[k]) ?? 0) > 0)
            ? 0
            : item.id === "personal"
              ? 1
              : 2;
        return rank(x) - rank(y);
      });
    const item = candidates.find(
      (i) =>
        !i.detailTab ||
        !result.some(
          (r) => r.action.type === "tab" && r.action.tab === i.detailTab,
        ),
    );
    if (!item) continue;
    result.push({
      id: `review-${item.id}`,
      title: `${item.title}의 빠진 혜택을 검토해 보세요`,
      reason: `${item.title}의 조건·증빙 검토 기록이 없어요. ${item.conditions[0]} 해당하지 않는 경우에도 조건을 확인한 뒤 검토 기록을 남길 수 있어요.`,
      priority: item.keys.some((k) => k !== "salary" && (value(a[k]) ?? 0) > 0)
        ? 30
        : group === "가족·감면"
          ? 35
          : 55,
      action: { type: "coverage", id: item.id },
      button: "해당 혜택 검토",
      criterion: `${group} 누락 검토`,
    });
  }
  const assessed = missing(["assessedNational", "assessedLocal"]);
  if (assessed.length)
    result.push({
      id: "assessed",
      title: "정산이 끝나면 결정세액을 확인해 주세요",
      reason:
        "영수증의 결정세액이 아직 확인되지 않았어요. 정산 전이라면 나중에 회사 영수증을 받은 뒤 확인하세요. 건너뛴 0원은 실제 확정 세금과 다를 수 있어요.",
      priority: 75,
      action: { type: "field", field: assessed[0] },
      button: "결정세액 확인",
      criterion: "급여·정산 자료",
    });
  return result.sort(
    (x, y) => x.priority - y.priority || x.id.localeCompare(y.id),
  );
}
export function scoreConclusion(score: BenefitScore, advice: ScoreAdvice[]) {
  const stage =
    score.score >= 90
      ? "마무리 확인 단계"
      : score.score >= 70
        ? "주요 준비 진행 단계"
        : score.score >= 40
          ? "자료·조건 보완 단계"
          : "기초 자료 확인 단계";
  return {
    stage,
    title: `현재 당신의 점수는 ${score.score}점입니다.`,
    description: advice.length
      ? `우선 ${advice[0].criterion}부터 보완하시길 추천합니다. 아래 추천 순서대로 확인해 보세요.`
      : "현재 지원 범위의 금액·조건·누락 검토를 모두 확인했어요. 제출 전 회사 공제신고서와 원본 증빙을 마지막으로 확인하세요.",
  };
}
