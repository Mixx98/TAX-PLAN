import { describe, it, expect } from "vitest";
import {
  coverageItems,
  coverageGroups,
  coverageState,
  coverageYearNotes,
} from "../src/domain/coverage";
import { benefitIds } from "../src/domain/benefitIds";
import {
  emptyRecord,
  confirmed,
  fields,
  recordSchema,
  type BenefitChecks,
} from "../src/domain/model";
import { invalidateBenefitChecks, benefitScore } from "../src/domain/benefits";
const find = (id: (typeof benefitIds)[number]) =>
  coverageItems.find((i) => i.id === id)!;
describe("혜택 안내 범위", () => {
  it("안내 ID가 유일하고 백업 허용 목록과 정확히 일치한다", () => {
    expect(new Set(coverageItems.map((i) => i.id)).size).toBe(
      benefitIds.length,
    );
    expect([...coverageItems.map((i) => i.id)].sort()).toEqual(
      [...benefitIds].sort(),
    );
    expect(
      coverageGroups.every((g) => coverageItems.some((i) => i.group === g)),
    ).toBe(true);
  });
  it("급여와 모든 공제 금액 항목을 안내하고 영수증 정산 세액을 혜택으로 세지 않는다", () => {
    const covered = new Set(coverageItems.flatMap((i) => i.keys));
    const excluded = [
      "prepaidNational",
      "prepaidLocal",
      "assessedNational",
      "assessedLocal",
    ];
    expect(
      fields
        .filter(([k]) => !excluded.includes(k))
        .every(([k]) => covered.has(k)),
    ).toBe(true);
    expect(excluded.every((k) => !covered.has(k as never))).toBe(true);
  });
  it("금액 필드가 없는 인적·자녀·혼인·특례도 누락하지 않는다", () => {
    for (const id of [
      "personal",
      "children",
      "marriage",
      "standard",
      "specialSaving",
      "foreign",
    ] as const)
      expect(find(id).keys).toEqual([]);
  });
  it("문화 시설·강습 제외·카드 공유 한도와 의료 실손 제외를 설명한다", () => {
    expect(find("culture").description).toContain("헬스장");
    expect(find("culture").conditions.join(" ")).toContain("2025년 7월 1일");
    expect(find("culture").conditions.join(" ")).toContain("독립 한도");
    expect(find("medical").conditions.join(" ")).toContain("실손보험금");
  });
  it("2026년 교육·투자 개정을 2025년 조건에 소급하지 않는다", () => {
    expect(coverageYearNotes("education", 2026).join(" ")).toContain(
      "소득요건이 폐지",
    );
    expect(coverageYearNotes("education", 2026).join(" ")).toContain("2학년");
    expect(coverageYearNotes("education", 2025).join(" ")).toContain(
      "2025년 사용액에 적용하지 않아요",
    );
    expect(coverageYearNotes("specialSaving", 2026).join(" ")).toContain(
      "2026년 5월 12일",
    );
    expect(coverageYearNotes("specialSaving", 2025).join(" ")).not.toContain(
      "2026년 5월 12일",
    );
  });
});
describe("조건 검토 기록과 금액 상태", () => {
  it("미입력·건너뜀·확인0원을 구분하고 검토 체크로 금액을 채우지 않는다", () => {
    const a = emptyRecord().amounts,
      checks: BenefitChecks = { reviewedBenefits: ["culture"] };
    expect(coverageState(find("culture"), a, checks)).toMatchObject({
      label: "미입력 1개",
      complete: false,
    });
    a.culture = confirmed(0, "skipped");
    expect(coverageState(find("culture"), a, checks)).toMatchObject({
      label: "건너뛴 금액 확인",
      complete: false,
    });
    a.culture = confirmed(0);
    expect(coverageState(find("culture"), a, checks)).toMatchObject({
      label: "조건 검토 기록됨",
      complete: true,
    });
  });
  it("기존 백업과 검토 기록이 있는 백업을 읽고 모르는 ID/중복은 거부한다", () => {
    const r = emptyRecord();
    expect(recordSchema.safeParse(r).success).toBe(true);
    r.benefitChecks = { reviewedBenefits: ["culture", "education"] };
    expect(recordSchema.safeParse(r).success).toBe(true);
    expect(
      recordSchema.safeParse({
        ...r,
        benefitChecks: { reviewedBenefits: ["culture", "culture"] },
      }).success,
    ).toBe(false);
    expect(
      recordSchema.safeParse({
        ...r,
        benefitChecks: { reviewedBenefits: ["bogus"] },
      }).success,
    ).toBe(false);
  });
  it("관련 금액 변경 시에만 검토를 지우며 총급여 변경 시 소득 조건 재검토를 요청한다", () => {
    const checks: BenefitChecks = {
      cards: true,
      donations: true,
      reviewedBenefits: ["culture", "education", "personal"],
    };
    expect(invalidateBenefitChecks(checks, ["culture"])).toMatchObject({
      cards: false,
      donations: true,
      reviewedBenefits: ["education", "personal"],
    });
    expect(
      invalidateBenefitChecks(checks, ["reimbursement"]).reviewedBenefits,
    ).toEqual(checks.reviewedBenefits);
    expect(
      invalidateBenefitChecks(checks, ["salary"]).reviewedBenefits,
    ).toBeUndefined();
  });
  it("안내 체크는 별도 검토 점수만 바꾸며 계산 조건 점수를 대신하지 않는다", () => {
    const a = emptyRecord().amounts;
    const before = benefitScore(a, 2026, {}),
      after = benefitScore(a, 2026, { reviewedBenefits: [...benefitIds] });
    expect(after.benefitPoints).toBe(before.benefitPoints);
    expect(after.dataPoints).toBe(before.dataPoints);
    expect(after.coveragePoints).toBeGreaterThan(0);
    expect(after.coverageComplete).toBeLessThan(benefitIds.length);
  });
});

it("지출을 0원에서 늘려도 확인 조건이 같으면 점수가 오르지 않는다", () => {
  const a = emptyRecord().amounts;
  for (const [k] of fields) a[k] = confirmed(0);
  a.salary = confirmed(50000000);
  const checks: BenefitChecks = {
    cards: true,
    children: 0,
    pension: true,
    insurance: true,
    donations: true,
    donationKind: "nonreligious",
    reviewedBenefits: [...benefitIds],
  };
  const before = benefitScore(a, 2026, checks);
  a.culture = confirmed(1000000);
  a.donation = confirmed(100000);
  a.pensionSaving = confirmed(1000000);
  expect(benefitScore(a, 2026, checks).score).toBe(before.score);
  expect(before).toMatchObject({ score: 100, coveragePoints: 20 });
});
