import { describe, expect, it } from "vitest";
import { emptyRecord, confirmed, fields } from "../src/domain/model";
import {
  insuranceRoom,
  pensionRoom,
  preparationItems,
} from "../src/domain/preparation";
import { amountTone, signedWon } from "../src/domain/format";
import { getLimitRules } from "../src/rules/limits";
function amounts(saving: number | null, irp: number | null) {
  const r = emptyRecord();
  if (saving !== null) r.amounts.pensionSaving = confirmed(saving);
  if (irp !== null) r.amounts.irp = confirmed(irp);
  return r.amounts;
}
describe("연금저축·IRP 기본 공제 한도", () => {
  it.each([2025, 2026])("%s년 단독·합산 한도를 함께 적용한다", (year) => {
    expect(pensionRoom(amounts(2600000, 0), year)).toMatchObject({
      used: 2600000,
      combinedRemaining: 6400000,
      savingRemaining: 3400000,
      irpRemaining: 6400000,
    });
    expect(pensionRoom(amounts(6000000, 3000000), year)).toMatchObject({
      used: 9000000,
      combinedRemaining: 0,
      savingRemaining: 0,
      irpRemaining: 0,
    });
  });
  it("연금저축 단독 한도 초과액을 IRP 공제 반영액으로 세지 않는다", () =>
    expect(pensionRoom(amounts(8000000, 1000000), 2026)).toMatchObject({
      used: 7000000,
      combinedRemaining: 2000000,
      savingRemaining: 0,
    }));
  it("IRP가 합산 한도를 채웠으면 연금저축에 별도 남은 한도를 권하지 않는다", () =>
    expect(pensionRoom(amounts(0, 9000000), 2025)).toMatchObject({
      savingRemaining: 0,
      irpRemaining: 0,
    }));
  it.each([
    [null, 0],
    [0, null],
    [null, null],
  ])("미입력은 0원으로 간주하지 않는다", (saving, irp) =>
    expect(
      pensionRoom(amounts(saving, irp), 2026)?.combinedRemaining,
    ).toBeNull(),
  );
  it("확인한 해당 없음과 0원은 계산에 사용할 수 있다", () => {
    const a = amounts(0, null);
    a.irp = { status: "notApplicable", amount: 0, source: "manual" };
    expect(pensionRoom(a, 2026)?.combinedRemaining).toBe(9000000);
  });
  it("한도 초과 시 음수 여유액을 만들지 않는다", () =>
    expect(
      pensionRoom(amounts(6000000, 12000000), 2026)?.combinedRemaining,
    ).toBe(0));
  it("지원하지 않는 연도에 한도를 재사용하지 않는다", () => {
    expect(pensionRoom(amounts(0, 0), 2024)).toBeNull();
    expect(getLimitRules(2024)).toBeNull();
  });
  it("연도별 스냅샷을 따로 보관한다", () =>
    expect(getLimitRules(2025)).not.toBe(getLimitRules(2026)));
});
describe("보험료 한도 범위", () => {
  it("공식 2026년 기준의 일반 보장성보험료만 계산한다", () => {
    const a = emptyRecord().amounts;
    a.insurance = confirmed(700000);
    expect(insuranceRoom(a, 2026)).toEqual({
      current: 700000,
      cap: 1000000,
      remaining: 300000,
    });
  });
  it("초과액을 추가 납입 여유로 표시하지 않는다", () => {
    const a = emptyRecord().amounts;
    a.insurance = confirmed(2000000);
    expect(insuranceRoom(a, 2026)?.remaining).toBe(0);
  });
  it("미입력 보험료의 잔여액은 표시하지 않는다", () =>
    expect(insuranceRoom(emptyRecord().amounts, 2026)?.remaining).toBeNull());
  it("검증하지 못한 연도의 보험료 한도는 숨긴다", () =>
    expect(insuranceRoom(emptyRecord().amounts, 2025)).toBeNull());
});
describe("증빙 준비 안내", () => {
  it("미입력 소득·세액 자료를 우선 안내한다", () =>
    expect(preparationItems(emptyRecord().amounts)[0].keys).toContain(
      "salary",
    ));
  it("결정세액을 포함해 모든 입력 항목을 추적한다", () => {
    const a = emptyRecord().amounts;
    const keys = preparationItems(a).flatMap((i) => i.keys);
    expect(new Set(keys).size).toBe(fields.length);
  });
  it("이미 확인한 0원·해당 없음 항목을 미입력으로 표시하지 않는다", () => {
    const a = emptyRecord().amounts;
    for (const [key] of fields)
      a[key] = { status: "notApplicable", amount: 0, source: "manual" };
    expect(preparationItems(a)).toEqual([]);
    a.medical = confirmed(0);
    expect(preparationItems(a)).toEqual([]);
  });
  it("기존 지출이 있으면 추가 지출 대신 증빙 확인을 안내한다", () => {
    const a = emptyRecord().amounts;
    for (const [key] of fields) a[key] = confirmed(0);
    a.medical = confirmed(90000);
    expect(preparationItems(a)[0]).toMatchObject({
      active: ["medical"],
      missing: [],
    });
  });
});
describe("금액 부호와 색상", () => {
  it.each([
    [1000, "positive-value", "+1,000원"],
    [-1000, "negative-value", "−1,000원"],
    [0, "neutral-value", "0원"],
    [null, "neutral-value", "미입력"],
  ])("%s원 상태를 구분한다", (n, tone, text) => {
    expect(amountTone(n as number | null)).toBe(tone);
    expect(signedWon(n as number | null)).toBe(text);
  });
});
