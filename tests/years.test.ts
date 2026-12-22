import { expect, it } from "vitest";
import { earnedIncomeDeduction, calculate } from "../src/domain/tax";
import { confirmed, emptyRecord } from "../src/domain/model";
import { getRules } from "../src/rules";
it.each([2025, 2026])("%s년 산식·한도와 연도별 규칙을 선택한다", (year) => {
  expect(earnedIncomeDeduction(33800000, year)).toBe(10320000);
  expect(earnedIncomeDeduction(1000000000, year)).toBe(20000000);
  const r = emptyRecord(year);
  r.amounts.salary = confirmed(50000000);
  expect(calculate(r.amounts, year)).toMatchObject({
    deduction: 12250000,
    estimate: null,
  });
  expect(calculate(r.amounts, year).version).toContain(String(year));
});
it("규칙 스냅샷을 공유하지 않고 미지원 연도는 거부한다", () => {
  expect(getRules(2025)?.earnedIncomeBrackets).not.toBe(
    getRules(2026)?.earnedIncomeBrackets,
  );
  expect(getRules(2024)).toBeNull();
  expect(() => earnedIncomeDeduction(50000000, 2024)).toThrow();
});
