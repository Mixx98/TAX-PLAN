import { describe, it, expect } from "vitest";
import { benefitScore } from "../src/domain/benefits";
import { scoreAdvice, scoreConclusion } from "../src/domain/scoreAdvice";
import { benefitIds } from "../src/domain/benefitIds";
import {
  emptyRecord,
  fields,
  confirmed,
  type Amounts,
  type BenefitChecks,
} from "../src/domain/model";
const all = (values: Partial<Record<keyof Amounts, number>> = {}) => {
  const a = emptyRecord().amounts;
  for (const [k] of fields) a[k] = confirmed(values[k] ?? 0);
  return a;
};
const complete: BenefitChecks = {
  cards: true,
  children: 0,
  pension: true,
  insurance: true,
  donations: true,
  donationKind: "nonreligious",
  reviewedBenefits: [...benefitIds],
};
describe("세분화 점수 기준", () => {
  it.each([2025, 2026])(
    "%s년 세부 배점 합계는 100이고 빈 자료는 0점이다",
    (year) => {
      const score = benefitScore(emptyRecord().amounts, year, {});
      expect(score.score).toBe(0);
      expect(score.criteria.reduce((sum, c) => sum + c.max, 0)).toBe(100);
      expect(score.criteria.length).toBe(year === 2026 ? 12 : 11);
    },
  );
  it("같은 한도라도 금액 확인과 자격 확인을 별도로 평가한다", () => {
    const a = all({ salary: 50000000, creditCard: 20000000 });
    const before = benefitScore(a, 2026, {}),
      after = benefitScore(a, 2026, { cards: true, children: 0 });
    expect(
      before.criteria.find((c) => c.id === "card-conditions")?.points,
    ).toBe(6);
    expect(after.criteria.find((c) => c.id === "card-conditions")?.points).toBe(
      12,
    );
    expect(before.dataPoints).toBe(after.dataPoints);
  });
  it("급여·세액과 일반 공제 금액은 서로 다른 중요도로 평가한다", () => {
    const a = all({ salary: 50000000 });
    const before = benefitScore(a, 2026, complete);
    a.prepaidNational = { status: "unknown", amount: null, source: "manual" };
    const missingCore = benefitScore(a, 2026, complete);
    a.prepaidNational = confirmed(0);
    a.education = { status: "unknown", amount: null, source: "manual" };
    const missingOther = benefitScore(a, 2026, complete);
    expect(before.dataPoints - missingCore.dataPoints).toBeGreaterThan(
      before.dataPoints - missingOther.dataPoints,
    );
  });
  it("미완료 기준이 남았으면 반올림으로 100점이 되지 않는다", () => {
    const a = all({ salary: 50000000 });
    const checks = {
      ...complete,
      reviewedBenefits: benefitIds.filter((id) => id !== "foreign"),
    };
    expect(benefitScore(a, 2026, checks).score).toBeLessThan(100);
    expect(benefitScore(a, 2026, complete).score).toBe(100);
  });
  it("소비/기부/연금 증액으로 같은 확인 상태의 점수가 오르지 않는다", () => {
    const a = all({ salary: 50000000 }),
      before = benefitScore(a, 2026, complete);
    a.culture = confirmed(1000000);
    a.donation = confirmed(100000);
    a.pensionSaving = confirmed(1000000);
    expect(benefitScore(a, 2026, complete).score).toBe(before.score);
  });
});
describe("점수 결론과 보완 추천", () => {
  it("빈 자료의 첫 추천은 총급여이며 실제 입력 항목으로 연결된다", () => {
    const a = emptyRecord().amounts,
      score = benefitScore(a, 2026, {}),
      advice = scoreAdvice(a, 2026, {}, score);
    expect(advice[0].action).toEqual({ type: "field", field: "salary" });
    expect(scoreConclusion(score, advice).title).toBe(
      "현재 당신의 점수는 0점입니다.",
    );
    expect(scoreConclusion(score, advice).description).toContain(
      "보완하시길 추천",
    );
  });
  it("의료비가 있고 실손이 미확인이면 이를 먼저 확인하도록 한다", () => {
    const a = all({ salary: 50000000, medical: 100000 });
    a.reimbursement = confirmed(0, "skipped");
    const advice = scoreAdvice(a, 2026, complete);
    expect(advice[0]).toMatchObject({
      id: "medical-reimbursement",
      action: { type: "field", field: "reimbursement" },
    });
    expect(advice[0].reason).toContain("귀속연도");
  });
  it("입력은 끝났지만 카드 조건이 남았으면 카드 탭으로 연결한다", () => {
    const a = all({ salary: 50000000, creditCard: 20000000 });
    const checks = { ...complete, cards: false, children: null };
    const advice = scoreAdvice(a, 2026, checks);
    expect(advice[0]).toMatchObject({
      id: "card-conditions",
      action: { type: "tab", tab: "cards" },
    });
    expect(advice[0].reason).toContain("자녀 수");
  });
  it("검토한 항목은 다시 권하지 않고 미검토 항목을 정확히 연다", () => {
    const a = all({ salary: 50000000 });
    const checks = {
      ...complete,
      reviewedBenefits: benefitIds.filter((id) => id !== "personal"),
    };
    const advice = scoreAdvice(a, 2026, checks);
    expect(advice).toHaveLength(1);
    expect(advice[0].action).toEqual({ type: "coverage", id: "personal" });
  });
  it("정산 전 결정세액은 나중에 확인할 수 있다고 안내한다", () => {
    const a = all({ salary: 50000000 });
    a.assessedNational = { status: "unknown", amount: null, source: "manual" };
    expect(scoreAdvice(a, 2026, complete)[0]).toMatchObject({ id: "assessed" });
    expect(scoreAdvice(a, 2026, complete)[0].reason).toContain("나중에");
  });
  it("범위 내 확인이 모두 끝나면 추천을 억지로 만들지 않는다", () => {
    const a = all({ salary: 50000000 }),
      score = benefitScore(a, 2026, complete),
      advice = scoreAdvice(a, 2026, complete, score);
    expect(advice).toEqual([]);
    expect(scoreConclusion(score, advice).description).toContain("회사");
  });
  it("지원하지 않는 2025년 보험 조건을 추천하지 않는다", () => {
    const a = all({ salary: 50000000, insurance: 700000 });
    expect(
      scoreAdvice(a, 2025, { ...complete, insurance: false }).some(
        (i) => i.id === "insurance-conditions",
      ),
    ).toBe(false);
  });
});

it("실제 총급여가 0원이라 적용 기준을 확인해야 하면 100점을 주지 않는다", () => {
  const a = all();
  expect(benefitScore(a, 2026, complete).score).toBeLessThan(100);
  expect(scoreAdvice(a, 2026, complete)[0].id).toBe("salary");
});
it("같은 연금·보험 탭에서도 보완할 정확한 영역으로 연결한다", () => {
  const a = all({
    salary: 50000000,
    pensionSaving: 1000000,
    insurance: 700000,
  });
  const advice = scoreAdvice(a, 2026, {
    ...complete,
    pension: false,
    insurance: false,
  });
  expect(
    advice.find((item) => item.id === "insurance-conditions")?.action,
  ).toMatchObject({ type: "tab", tab: "accounts", anchor: "insurance" });
  expect(
    advice.find((item) => item.id === "pension-conditions")?.action,
  ).toMatchObject({ type: "tab", tab: "accounts", anchor: "pension" });
});

it("계산 조건을 체크해도 건너뛴 0원이 확인 자료로 바뀌거나 추천에서 빠지지 않는다", () => {
  const a = all({ salary: 50000000 });
  a.culture = confirmed(0, "skipped");
  const score = benefitScore(a, 2026, complete),
    advice = scoreAdvice(a, 2026, complete, score);
  expect(score.verifiedKeys).not.toContain("culture");
  expect(score.score).toBeLessThan(100);
  expect(
    advice.some(
      (item) => item.action.type === "field" && item.action.field === "culture",
    ),
  ).toBe(true);
  expect(scoreConclusion(score, advice).description).toContain("보완");
});
