import { describe, it, expect } from "vitest";
import {
  emptyRecord,
  fields,
  confirmed,
  moneySchema,
  recordSchema,
  type Amounts,
  type BenefitChecks,
} from "../src/domain/model";
import {
  cardBenefit,
  donationBenefit,
  benefitScore,
} from "../src/domain/benefits";
const all = (values: Partial<Record<keyof Amounts, number>> = {}) => {
  const a = emptyRecord().amounts;
  for (const [k] of fields) a[k] = confirmed(values[k] ?? 0);
  return a;
};
const cardChecks: BenefitChecks = { cards: true, children: 0 };
describe("카드 소득공제 법정 한도", () => {
  it.each([
    [0, 5300000],
    [1, 5800000],
    [2, 6300000],
  ] as const)("국세청 2026 예시 자녀 %s명", (children, deduction) => {
    const a = all({
      salary: 68000000,
      creditCard: 30000000,
      cash: 5000000,
      debitCard: 2000000,
      market: 3000000,
      transport: 2000000,
      culture: 1000000,
    });
    expect(cardBenefit(a, 2026, { cards: true, children })).toMatchObject({
      ready: true,
      rawDeduction: 6350000,
      deduction,
    });
  });
  it("2025년에는 자녀 추가 한도를 적용하지 않는다", () =>
    expect(
      cardBenefit(all({ salary: 68000000, creditCard: 50000000 }), 2025, {
        cards: true,
        children: 2,
      }),
    ).toMatchObject({ basicCap: 3000000 }));
  it("25% 미만 사용액은 공제액 0원", () =>
    expect(
      cardBenefit(
        all({ salary: 40000000, creditCard: 9000000 }),
        2026,
        cardChecks,
      ),
    ).toMatchObject({ deduction: 0, thresholdRemaining: 1000000 }));
  it("최저 사용금액을 낮은 공제율부터 차감한다", () =>
    expect(
      cardBenefit(
        all({ salary: 40000000, creditCard: 5000000, cash: 10000000 }),
        2026,
        cardChecks,
      ),
    ).toMatchObject({ rawDeduction: 1500000 }));
  it("30% 사용분을 넘은 기준금액은 40% 사용분에서 차감한다", () =>
    expect(
      cardBenefit(
        all({ salary: 40000000, cash: 5000000, market: 10000000 }),
        2026,
        cardChecks,
      ),
    ).toMatchObject({ rawDeduction: 2000000 }));
  it("7천만원 초과 문화비는 원래 결제수단 비율로 계산한다", () => {
    const a = all({ salary: 80000000, creditCard: 20000000, culture: 1000000 });
    expect(cardBenefit(a, 2026, cardChecks)?.ready).toBe(false);
    expect(
      cardBenefit(a, 2026, { ...cardChecks, cultureCredit: 1000000 }),
    ).toMatchObject({ rawDeduction: 150000, basicCap: 2500000 });
    expect(
      cardBenefit(a, 2026, { ...cardChecks, cultureCredit: 0 }),
    ).toMatchObject({ rawDeduction: 300000 });
  });
  it("미입력·자녀수 미선택·자격 미확인에는 활용률을 확정하지 않는다", () => {
    expect(cardBenefit(emptyRecord().amounts, 2026, cardChecks)?.ready).toBe(
      false,
    );
    expect(
      cardBenefit(all({ salary: 50000000 }), 2026, { cards: true })?.ready,
    ).toBe(false);
    expect(
      cardBenefit(all({ salary: 50000000 }), 2026, { children: 0 })?.ready,
    ).toBe(false);
    expect(cardBenefit(all(), 2024, cardChecks)).toBeNull();
  });
  it("추가 한도 비교 선택이 실제 공제액을 바꾸지 않는다", () => {
    const a = all({ salary: 50000000, creditCard: 50000000, market: 10000000 });
    const x = cardBenefit(a, 2026, { ...cardChecks, cardExtra: true }),
      y = cardBenefit(a, 2026, { ...cardChecks, cardExtra: false });
    expect(x?.ready && y?.ready && x.deduction === y.deduction).toBe(true);
  });
});
describe("기부 유형과 연도별 한도", () => {
  const checks: BenefitChecks = {
    donations: true,
    donationKind: "nonreligious",
  };
  it.each([
    [2025, 105909],
    [2026, 130909],
  ])("고향사랑 %s년 20만원 국세 공제 구간", (year, credit) => {
    const r = donationBenefit(
      all({ salary: 50000000, hometown: 200000 }),
      year,
      checks,
    );
    expect(r?.ready && r.items[1]).toMatchObject({
      cap: 20000000,
      credit,
      firstTier: 1,
    });
  });
  it("앞선 정치자금·고향사랑 금액을 일반기부 소득기준에서 차감한다", () => {
    const r = donationBenefit(
      all({
        salary: 50000000,
        political: 1000000,
        hometown: 2000000,
        donation: 2000000,
      }),
      2026,
      checks,
    );
    expect(r?.ready && r.items[2]).toMatchObject({
      cap: 10425000,
      credit: 300000,
    });
  });
  it("종교단체 단일 유형은 10% 한도를 사용한다", () => {
    const r = donationBenefit(
      all({ salary: 50000000, donation: 5000000 }),
      2026,
      { ...checks, donationKind: "religious" },
    );
    expect(r?.ready && r.items[2]).toMatchObject({
      cap: 3775000,
      eligible: 3775000,
    });
  });
  it("혼합·이월·특례를 단순 일반기부 계산에 섞지 않는다", () => {
    expect(
      donationBenefit(all({ salary: 50000000, donation: 100000 }), 2026, {
        ...checks,
        donationKind: "mixed",
      })?.ready,
    ).toBe(false);
    expect(
      donationBenefit(
        all({ salary: 50000000, specialDonation: 100000 }),
        2026,
        checks,
      )?.ready,
    ).toBe(false);
  });
  it("첫 10만원 구간을 다 채워도 연간 한도가 100%라고 표시하지 않는다", () => {
    const r = donationBenefit(
      all({ salary: 50000000, hometown: 100000 }),
      2026,
      checks,
    );
    expect(r?.ready && r.items[1]).toMatchObject({
      firstTier: 1,
      utilization: 0.005,
    });
  });
});
describe("건너뛰기와 혜택 확인 점수", () => {
  it("0원 건너뛰기만 저장 가능하며 기존 백업도 읽는다", () => {
    expect(moneySchema.safeParse(confirmed(0, "skipped")).success).toBe(true);
    expect(
      moneySchema.safeParse({
        status: "confirmed",
        amount: 1,
        source: "skipped",
      }).success,
    ).toBe(false);
    expect(recordSchema.safeParse(emptyRecord()).success).toBe(true);
  });
  it("미확인 건너뛰기를 모두 0원으로 채워도 만점을 주지 않는다", () => {
    const a = all();
    for (const [k] of fields) a[k] = confirmed(0, "skipped");
    expect(benefitScore(a, 2026, {})).toMatchObject({ score: 0, skipped: 30 });
  });
  it("소비·기부 금액 증가가 확인 점수를 올리지 않는다", () => {
    const checks = {
      ...cardChecks,
      donations: true,
      donationKind: "nonreligious" as const,
    };
    const a = all({ salary: 50000000, creditCard: 10000000, donation: 100000 });
    const b = all({
      salary: 50000000,
      creditCard: 50000000,
      donation: 5000000,
    });
    expect(benefitScore(a, 2026, checks).score).toBe(
      benefitScore(b, 2026, checks).score,
    );
    expect(benefitScore(a, 2026, checks).items).not.toEqual(
      benefitScore(b, 2026, checks).items,
    );
  });
  it("조건 미확인 범위를 보여주며 확인 후 범위를 좁힌다", () => {
    const a = all({ salary: 50000000, creditCard: 20000000 });
    expect(benefitScore(a, 2026, {})).toMatchObject({
      score: 40,
      upper: 100,
      pending: 1,
    });
    expect(benefitScore(a, 2026, cardChecks)).toMatchObject({
      score: 100,
      upper: 100,
      pending: 0,
    });
  });
});

import { invalidateBenefitChecks } from "../src/domain/benefits";
it("금액 변경은 관련 혜택 조건만 다시 확인하게 한다", () => {
  const checks = {
    cards: true,
    pension: true,
    donations: true,
    insurance: true,
    children: 1 as const,
  };
  expect(invalidateBenefitChecks(checks, ["reimbursement"])).toEqual(checks);
  expect(invalidateBenefitChecks(checks, ["salary"])).toMatchObject({
    cards: false,
    donations: false,
    pension: true,
    children: 1,
  });
  expect(invalidateBenefitChecks(checks, ["irp", "insurance"])).toMatchObject({
    cards: true,
    donations: true,
    pension: false,
    insurance: false,
  });
});
