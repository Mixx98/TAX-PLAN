import {
  invalidateCoverage,
  coverageItems,
  coverageState,
  coverageGroups,
} from "./coverage";
import { benefitRules } from "../rules/benefits";
import {
  type Amounts,
  type BenefitChecks,
  type FieldKey,
  fields,
  value,
} from "./model";
import { earnedIncomeDeduction } from "./tax";
import { pensionRoom, insuranceRoom } from "./preparation";
export const benefitSource =
  "https://www.nts.go.kr/comm/nttFileDownload.do?fileKey=b90a370fd43876bc1cd981fcc66f2928";
export const cardKeys: FieldKey[] = [
  "creditCard",
  "debitCard",
  "cash",
  "market",
  "transport",
  "culture",
];
export const donationKeys: FieldKey[] = [
  "donation",
  "hometown",
  "political",
  "specialDonation",
];
export const supportedYear = (year: number) => year === 2025 || year === 2026;
const ratio = (used: number, cap: number) =>
  cap > 0 ? Math.min(1, Math.max(0, used / cap)) : 0;
export type PendingBenefit = { ready: false; reason: string; field?: FieldKey };
export type CardBenefit =
  | PendingBenefit
  | {
      ready: true;
      total: number;
      threshold: number;
      rawDeduction: number;
      basicCap: number;
      basicUsed: number;
      extraCap: number;
      extraUsed: number;
      deduction: number;
      remaining: number;
      evaluatedCap: number;
      utilization: number;
      evaluateExtra: boolean;
      thresholdRemaining: number;
    };
export function cardBenefit(
  a: Amounts,
  year: number,
  checks: BenefitChecks,
): CardBenefit | null {
  const rules = benefitRules(year);
  if (!rules) return null;
  const missing = (["salary", ...cardKeys] as FieldKey[]).find(
    (k) => a[k].status === "unknown",
  );
  if (missing)
    return {
      ready: false,
      reason: "총급여와 결제수단별 금액을 모두 입력해 주세요.",
      field: missing,
    };
  const salary = value(a.salary)!;
  if (salary <= 0)
    return {
      ready: false,
      reason:
        "총급여가 0원이면 카드 공제 기준을 평가할 수 없어요. 실제 총급여를 확인해 주세요.",
      field: "salary",
    };
  if (year === 2026 && checks.children == null)
    return {
      ready: false,
      reason:
        "2026년 자녀 수별 기본 한도를 위해 공제대상 자녀 수를 선택해 주세요.",
    };
  const [credit, debit, cash, market, transport, culture] = cardKeys.map((k) =>
    value(a[k])!,
  );
  const low = salary <= rules.salaryBoundary;
  let ordinaryCredit = credit,
    ordinaryCash = debit + cash;
  const cultural = low ? culture : 0;
  if (!low && culture > 0) {
    if (checks.cultureCredit == null || checks.cultureCredit > culture)
      return {
        ready: false,
        reason:
          "총급여 7천만원 초과 시 문화비를 원래 결제수단으로 나눠야 해요. 문화비 중 신용카드 결제액을 확인해 주세요.",
      };
    ordinaryCredit += checks.cultureCredit;
    ordinaryCash += culture - checks.cultureCredit;
  }
  if (!checks.cards)
    return {
      ready: false,
      reason:
        "근로기간의 공제대상 사용액이며 항목 간 중복과 제외 지출이 없음을 확인해 주세요.",
    };
  const total = credit + debit + cash + market + transport + culture;
  // Quarter-won units retain the exact 25% threshold until final won truncation.
  let thresholdUnits = salary;
  const creditUnits = Math.min(thresholdUnits, ordinaryCredit * 4);
  thresholdUnits -= creditUnits;
  const cashUnits = Math.min(thresholdUnits, (ordinaryCash + cultural) * 4);
  thresholdUnits -= cashUnits;
  const specialUnits = Math.min(thresholdUnits, (market + transport) * 4);
  const weighted =
    ordinaryCredit * 15 +
    (ordinaryCash + cultural) * 30 +
    (market + transport) * 40;
  const rawDeduction = Math.max(
    0,
    Math.floor(
      (weighted * 4 - creditUnits * 15 - cashUnits * 30 - specialUnits * 40) /
        400,
    ),
  );
  const children = year === 2026 ? checks.children! : 0;
  const basicCap =
    (low ? rules.basicLow : rules.basicHigh) +
    children * (low ? rules.childLow : rules.childHigh);
  const extraCap = low ? rules.extraLow : rules.extraHigh;
  const basicUsed = Math.min(basicCap, rawDeduction);
  const specialEligible = Math.floor(
    (cultural * 30 + (market + transport) * 40) / 100,
  );
  const extraUsed = Math.max(
    0,
    Math.min(rawDeduction - basicUsed, specialEligible, extraCap),
  );
  const deduction = basicUsed + extraUsed;
  const evaluateExtra = checks.cardExtra ?? market + transport + cultural > 0;
  const evaluatedCap = basicCap + (evaluateExtra ? extraCap : 0);
  return {
    ready: true,
    total,
    threshold: salary / 4,
    thresholdRemaining: Math.max(0, Math.ceil(salary / 4 - total)),
    rawDeduction,
    basicCap,
    basicUsed,
    extraCap,
    extraUsed,
    deduction,
    evaluatedCap,
    evaluateExtra,
    remaining: Math.max(0, evaluatedCap - deduction),
    utilization: ratio(deduction, evaluatedCap),
  };
}
export type DonationItem = {
  id: "political" | "hometown" | "donation";
  label: string;
  current: number;
  eligible: number;
  cap: number;
  credit: number;
  creditCap: number;
  utilization: number;
  firstTier: number | null;
};
export type DonationBenefit =
  PendingBenefit | { ready: true; income: number; items: DonationItem[] };
const stepped = (
  n: number,
  first: number,
  firstRate: number,
  nextRate: number,
) =>
  Math.floor(
    Math.min(n, first) * firstRate + Math.max(0, n - first) * nextRate,
  );
export function donationBenefit(
  a: Amounts,
  year: number,
  checks: BenefitChecks,
): DonationBenefit | null {
  const rules = benefitRules(year);
  if (!rules) return null;
  const missing = (["salary", ...donationKeys] as FieldKey[]).find(
    (k) => a[k].status === "unknown",
  );
  if (missing)
    return {
      ready: false,
      reason: "총급여와 기부 유형별 금액을 모두 확인해 주세요.",
      field: missing,
    };
  if (!checks.donations)
    return {
      ready: false,
      reason:
        "본인 근로소득만 있고 올해 적격 기부금이며 특례·이월·우리사주·재난지역 특례가 없음을 확인해 주세요.",
    };
  if (value(a.specialDonation)! > 0)
    return {
      ready: false,
      reason:
        "특례·이월기부금은 기부 연도·유형별 추가 자료가 필요해요. 일반 기부 한도와 섞어서 계산하지 않아요.",
      field: "specialDonation",
    };
  const general = value(a.donation)!;
  if (
    general > 0 &&
    !["nonreligious", "religious"].includes(checks.donationKind ?? "")
  )
    return {
      ready: false,
      reason:
        "일반기부금이 종교단체 외인지 종교단체인지 확인해 주세요. 두 유형 혼합은 세부 금액이 필요해요.",
      field: "donation",
    };
  const salary = value(a.salary)!;
  if (salary <= 0)
    return {
      ready: false,
      reason: "기부 한도의 기준이 되는 실제 총급여를 확인해 주세요.",
      field: "salary",
    };
  const income = Math.max(0, salary - earnedIncomeDeduction(salary, year));
  const political = value(a.political)!,
    hometown = value(a.hometown)!;
  const politicalEligible = Math.min(political, income);
  const hometownCap = Math.min(
    rules.hometownCap,
    Math.max(0, income - politicalEligible),
  );
  const hometownEligible = Math.min(hometown, hometownCap);
  const generalCap = Math.floor(
    Math.max(0, income - politicalEligible - hometownEligible) *
      (checks.donationKind === "religious"
        ? rules.generalReligiousRate
        : rules.generalNonreligiousRate),
  );
  const politicalCredit = (n: number) =>
    Math.floor(
      (Math.min(n, 100000) * 100) / 110 +
        Math.min(Math.max(n - 100000, 0), 29900000) * 0.15 +
        Math.max(0, n - 30000000) * 0.25,
    );
  const hometownCredit = (n: number) =>
    Math.floor(
      (Math.min(n, 100000) * 100) / 110 +
        (year === 2026
          ? Math.min(Math.max(n - 100000, 0), 100000) *
              rules.hometownMiddleRate +
            Math.max(n - 200000, 0) * 0.15
          : Math.max(n - 100000, 0) * 0.15),
    );
  const make = (
    id: DonationItem["id"],
    label: string,
    current: number,
    cap: number,
    credit: (n: number) => number,
    first: boolean,
  ): DonationItem => {
    const eligible = Math.min(current, cap);
    return {
      id,
      label,
      current,
      cap,
      eligible,
      credit: credit(eligible),
      creditCap: credit(cap),
      utilization: ratio(eligible, cap),
      firstTier: first ? ratio(eligible, Math.min(cap, 100000)) : null,
    };
  };
  return {
    ready: true,
    income,
    items: [
      make(
        "political",
        "정치자금기부금",
        political,
        income,
        politicalCredit,
        true,
      ),
      make(
        "hometown",
        "고향사랑기부금",
        hometown,
        hometownCap,
        hometownCredit,
        true,
      ),
      make(
        "donation",
        checks.donationKind === "religious"
          ? "일반기부금 · 종교단체"
          : "일반기부금 · 종교단체 외",
        general,
        generalCap,
        (n) => stepped(n, 10000000, 0.15, 0.3),
        false,
      ),
    ],
  };
}
export const settlementKeys: FieldKey[] = [
  "salary",
  "prepaidNational",
  "prepaidLocal",
  "assessedNational",
  "assessedLocal",
];
export type ScoreCriterion = {
  id: string;
  group: "data" | "conditions" | "coverage";
  label: string;
  max: number;
  points: number;
  checks: { label: string; done: boolean }[];
};
const criterion = (
  id: string,
  group: ScoreCriterion["group"],
  label: string,
  max: number,
  checks: ScoreCriterion["checks"],
): ScoreCriterion => ({
  id,
  group,
  label,
  max,
  checks,
  points: checks.length
    ? (max * checks.filter((c) => c.done).length) / checks.length
    : 0,
});
export type BenefitScore = {
  score: number;
  upper: number;
  verified: number;
  verifiedKeys: FieldKey[];
  criteria: ScoreCriterion[];
  skipped: number;
  skippedKeys: FieldKey[];
  dataPoints: number;
  benefitPoints: number;
  coveragePoints: number;
  coverageComplete: number;
  coverageTotal: number;
  reviewPending: number;
  pending: number;
  items: { label: string; ratio: number | null; utilization: number | null }[];
};
export function benefitScore(
  a: Amounts,
  year: number,
  checks: BenefitChecks,
): BenefitScore {
  const verifiedKeys = new Set<FieldKey>(
    fields
      .filter(([k]) => a[k].status !== "unknown" && a[k].source !== "skipped")
      .map(([k]) => k),
  );
  const noExpense = (keys: FieldKey[]) =>
    keys.every((k) => a[k].status === "notApplicable");
  const items: BenefitScore["items"] = [];
  const p = pensionRoom(a, year);
  if (p)
    items.push({
      label: "연금계좌",
      ratio:
        noExpense(["pensionSaving", "irp"]) ||
        (checks.pension && p.used !== null)
          ? 1
          : null,
      utilization:
        checks.pension && p.used !== null ? ratio(p.used, 9000000) : null,
    });
  const i = insuranceRoom(a, year);
  if (i)
    items.push({
      label: "일반 보장성보험료",
      ratio:
        noExpense(["insurance"]) || (checks.insurance && i.remaining !== null)
          ? 1
          : null,
      utilization:
        checks.insurance && i.remaining !== null
          ? ratio(i.cap - i.remaining, i.cap)
          : null,
    });
  const card = cardBenefit(a, year, checks);
  if (supportedYear(year))
    items.push({
      label: "카드·현금영수증",
      ratio: noExpense(cardKeys) || card?.ready ? 1 : null,
      utilization: card?.ready ? card.utilization : null,
    });
  const d = donationBenefit(a, year, checks);
  if (supportedYear(year)) {
    const active = d?.ready ? d.items.filter((item) => item.current > 0) : [];
    items.push({
      label: "기부금",
      ratio: noExpense(donationKeys) || d?.ready ? 1 : null,
      utilization:
        d?.ready && active.length
          ? active.reduce((sum, item) => sum + item.utilization, 0) /
            active.length
          : null,
    });
  }
  const missingCheck = (keys: FieldKey[]) =>
    keys.every((k) => verifiedKeys.has(k));
  const dataCriterion = (
    id: string,
    label: string,
    max: number,
    keys: FieldKey[],
  ) =>
    criterion(
      id,
      "data",
      label,
      max,
      keys.map((k) => ({
        label: fields.find(([key]) => key === k)![1],
        done:
          verifiedKeys.has(k) && (k !== "salary" || (value(a.salary) ?? 0) > 0),
      })),
    );
  const criteria: ScoreCriterion[] = [
    dataCriterion("settlement-data", "급여·정산 자료", 16, settlementKeys),
    dataCriterion(
      "deduction-data",
      "공제 금액 자료",
      24,
      fields.map(([k]) => k).filter((k) => !settlementKeys.includes(k)),
    ),
  ];
  const cardWeight = i ? 12 : 16,
    pensionWeight = i ? 10 : 12,
    donationWeight = i ? 10 : 12;
  if (supportedYear(year))
    criteria.push(
      criterion(
        "card-conditions",
        "conditions",
        "카드·문화·교통 조건",
        cardWeight,
        [
          {
            label: "결제수단별 금액 확인",
            done: noExpense(cardKeys) || missingCheck(cardKeys),
          },
          {
            label: "총급여 기준 확인",
            done:
              noExpense(cardKeys) ||
              (verifiedKeys.has("salary") && (value(a.salary) ?? 0) > 0),
          },
          {
            label: "자녀 수·문화비 결제수단 확인",
            done:
              noExpense(cardKeys) ||
              (verifiedKeys.has("salary") &&
                (value(a.salary) ?? 0) > 0 &&
                (year !== 2026 || checks.children != null) &&
                ((value(a.salary) ?? 0) <= 70000000 ||
                  (value(a.culture) ?? 0) === 0 ||
                  (checks.cultureCredit != null &&
                    checks.cultureCredit <= (value(a.culture) ?? 0)))),
          },
          {
            label: "공제대상·중복 제외 확인",
            done: noExpense(cardKeys) || !!card?.ready,
          },
        ],
      ),
    );
  if (p)
    criteria.push(
      criterion(
        "pension-conditions",
        "conditions",
        "연금계좌 조건",
        pensionWeight,
        [
          {
            label: "연금저축·IRP 금액 확인",
            done:
              noExpense(["pensionSaving", "irp"]) ||
              missingCheck(["pensionSaving", "irp"]),
          },
          {
            label: "본인 납입·DC/ISA 등 적용 범위 확인",
            done:
              noExpense(["pensionSaving", "irp"]) ||
              (!!checks.pension && p.used !== null),
          },
        ],
      ),
    );
  if (supportedYear(year))
    criteria.push(
      criterion(
        "donation-conditions",
        "conditions",
        "기부금 조건",
        donationWeight,
        [
          {
            label: "유형별 기부액 확인",
            done: noExpense(donationKeys) || missingCheck(donationKeys),
          },
          {
            label: "기부 유형·특례/이월 구분",
            done:
              noExpense(donationKeys) ||
              (missingCheck(donationKeys) &&
                value(a.specialDonation) === 0 &&
                (value(a.donation) === 0 ||
                  checks.donationKind === "nonreligious" ||
                  checks.donationKind === "religious")),
          },
          {
            label: "본인 귀속·공제대상 범위 확인",
            done: noExpense(donationKeys) || !!d?.ready,
          },
        ],
      ),
    );
  if (i)
    criteria.push(
      criterion("insurance-conditions", "conditions", "보장성보험 조건", 8, [
        {
          label: "보험료 금액 확인",
          done: noExpense(["insurance"]) || missingCheck(["insurance"]),
        },
        {
          label: "대상자·납입기간·장애인전용 구분",
          done:
            noExpense(["insurance"]) ||
            (!!checks.insurance && i.remaining !== null),
        },
      ]),
    );
  const reviewWeights = [3, 4, 4, 3, 4, 2];
  for (const [index, group] of coverageGroups.entries())
    criteria.push(
      criterion(
        `coverage-${index}`,
        "coverage",
        `${group} 누락 검토`,
        reviewWeights[index],
        coverageItems
          .filter((item) => item.group === group)
          .map((item) => ({
            label: item.title,
            done: coverageState(item, a, checks).complete,
          })),
      ),
    );
  const points = (group: ScoreCriterion["group"]) =>
    criteria
      .filter((c) => c.group === group)
      .reduce((sum, c) => sum + c.points, 0);
  const dataPoints = points("data"),
    benefitPoints = points("conditions"),
    coveragePoints = points("coverage");
  const pending = items.filter((item) => item.ratio === null).length;
  const coverageComplete = coverageItems.filter(
    (item) => coverageState(item, a, checks).complete,
  ).length;
  const reviewPending = coverageItems.length - coverageComplete;
  const allComplete = criteria.every((c) =>
    c.checks.every((check) => check.done),
  );
  const total = allComplete
    ? Math.round(criteria.reduce((sum, item) => sum + item.max, 0))
    : Math.min(99, Math.round(dataPoints + benefitPoints + coveragePoints));
  const skippedKeys = fields
    .filter(([k]) => a[k].source === "skipped" && !verifiedKeys.has(k))
    .map(([k]) => k);
  return {
    skippedKeys,
    score: total,
    verifiedKeys: [...verifiedKeys],
    criteria,
    upper: Math.max(total, Math.round(dataPoints + 60)),
    verified: verifiedKeys.size,
    skipped: fields.filter(
      ([k]) => a[k].source === "skipped" && !verifiedKeys.has(k),
    ).length,
    coveragePoints: Math.round(coveragePoints),
    coverageComplete,
    coverageTotal: coverageItems.length,
    reviewPending,
    dataPoints: Math.round(dataPoints),
    benefitPoints: Math.round(benefitPoints),
    pending,
    items,
  };
}

/** Preserve unrelated confirmations when a single amount changes. */
export function invalidateBenefitChecks(
  checks: BenefitChecks | undefined,
  keys: FieldKey[],
): BenefitChecks {
  const next = { ...checks };
  if (keys.some((k) => k === "pensionSaving" || k === "irp"))
    next.pension = false;
  if (keys.includes("insurance")) next.insurance = false;
  if (keys.some((k) => k === "salary" || cardKeys.includes(k)))
    next.cards = false;
  if (keys.some((k) => k === "salary" || donationKeys.includes(k)))
    next.donations = false;
  return invalidateCoverage(next, keys);
}
