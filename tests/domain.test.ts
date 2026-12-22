import { describe, expect, it } from "vitest";
import {
  backupSchema,
  confirmed,
  emptyRecord,
  moneySchema,
  recordSchema,
} from "../src/domain/model";
import { calculate, earnedIncomeDeduction, reconcile } from "../src/domain/tax";
import { backup, parseBackup, parseCsv } from "../src/adapters/files";
import { decryptBackup, encryptBackup } from "../src/adapters/crypto";

describe("금액 상태 계약", () => {
  it("미입력과 0원, 해당 없음을 구분한다", () => {
    expect(emptyRecord().amounts.salary.amount).toBeNull();
    expect(confirmed(0)).toMatchObject({ status: "confirmed", amount: 0 });
    expect(
      moneySchema.safeParse({ status: "unknown", amount: 0, source: "manual" })
        .success,
    ).toBe(false);
    expect(
      moneySchema.safeParse({
        status: "notApplicable",
        amount: 1,
        source: "manual",
      }).success,
    ).toBe(false);
  });
  it.each([-1, 1.1, NaN, Infinity, Number.MAX_SAFE_INTEGER])(
    "잘못된 금액 %s를 거부한다",
    (amount) => expect(() => confirmed(amount)).toThrow(),
  );
});
describe("국세청 근로소득공제 참고 산식", () => {
  it("공식 총급여 3,380만원 예제를 대조한다", () => {
    expect(earnedIncomeDeduction(33_800_000)).toBe(10_320_000);
  });
  it.each([
    [0, 0],
    [5_000_000, 3_500_000],
    [15_000_000, 7_500_000],
    [45_000_000, 12_000_000],
    [100_000_000, 14_750_000],
    [1_000_000_000, 20_000_000],
  ])("%s원 경계와 상한", (salary, expected) =>
    expect(earnedIncomeDeduction(salary)).toBe(expected),
  );
  it.each([5_000_000, 15_000_000, 45_000_000, 100_000_000])(
    "경계 %s 직전·직후는 연속적이다",
    (edge) => {
      expect(
        earnedIncomeDeduction(edge + 1) - earnedIncomeDeduction(edge - 1),
      ).toBeLessThanOrEqual(2);
    },
  );
  it("음수 급여는 계산하지 않는다", () =>
    expect(() => earnedIncomeDeduction(-1)).toThrow());
});
describe("정산과 미지원 규칙", () => {
  it.each([
    [100, 40, 60],
    [20, 40, -20],
    [0, 0, 0],
    [null, 0, null],
    [0, null, null],
  ])("기납부 %s / 결정 %s", (prepaid, assessed, expected) =>
    expect(reconcile(prepaid, assessed)).toBe(expected),
  );
  it("국세와 지방세 중 하나가 없으면 합계를 만들지 않는다", () => {
    const r = emptyRecord();
    r.amounts.prepaidNational = confirmed(100);
    r.amounts.assessedNational = confirmed(50);
    expect(calculate(r.amounts, 2026)).toMatchObject({
      national: 50,
      local: null,
      total: null,
      estimate: null,
    });
  });
  it("지방세는 별도 입력 값으로 정산한다", () => {
    const r = emptyRecord();
    Object.assign(r.amounts, {
      prepaidNational: confirmed(100),
      assessedNational: confirmed(80),
      prepaidLocal: confirmed(80),
      assessedLocal: confirmed(0),
    });
    expect(calculate(r.amounts, 2026).total).toBe(100);
  });
  it("다른 연도에 2026 산식을 재사용하지 않는다", () => {
    const r = emptyRecord(2024);
    r.amounts.salary = confirmed(50_000_000);
    expect(calculate(r.amounts, 2024).deduction).toBeNull();
  });
  it("시나리오 재계산은 원본에 영향을 주지 않는다", () => {
    const r = emptyRecord();
    const draft = structuredClone(r.amounts);
    draft.assessedNational = confirmed(0);
    calculate(draft, 2026);
    expect(r.amounts.assessedNational.status).toBe("unknown");
  });
});
describe("파일 검증 및 중복 방지", () => {
  it("월·분류 중복 레코드를 거부한다", () => {
    const record = emptyRecord();
    record.monthly = [
      { month: 1, category: "cash", amount: 1 },
      { month: 1, category: "cash", amount: 2 },
    ];
    expect(recordSchema.safeParse(record).success).toBe(false);
  });
  it("시나리오 ID 중복을 거부한다", () => {
    const record = emptyRecord();
    const scenario = { id: "same", name: "합성", amounts: record.amounts };
    record.scenarios = [scenario, scenario];
    expect(recordSchema.safeParse(record).success).toBe(false);
  });
  it("체크리스트 중복을 거부한다", () => {
    expect(
      recordSchema.safeParse({ ...emptyRecord(), checklist: ["a", "a"] })
        .success,
    ).toBe(false);
  });
  it("백업 왕복에 모든 상태를 유지한다", () => {
    const r = emptyRecord();
    r.amounts.salary = confirmed(0);
    expect(parseBackup(backup([r]))).toEqual([r]);
  });
  it("동일 연도 중복을 거부한다", () =>
    expect(
      backupSchema.safeParse({
        format: "TAX-PLAN",
        version: 1,
        records: [emptyRecord(), emptyRecord()],
      }).success,
    ).toBe(false));
  it("누락된 필드와 미래 스키마를 거부한다", () => {
    const r = emptyRecord();
    expect(recordSchema.safeParse({ ...r, schemaVersion: 2 }).success).toBe(
      false,
    );
    expect(recordSchema.safeParse({ ...r, amounts: {} }).success).toBe(false);
  });
  it("CSV 0원을 유지한다", () =>
    expect(parseCsv("\uFEFFfield,amount\r\nsalary,0").salary).toEqual(
      confirmed(0, "import"),
    ));
  it.each([
    "field,amount\nsalary,1\nsalary,2",
    "field,amount\nsalary,-1",
    "field,amount\nsalary,=1+1",
    "field,amount\nunknown,3",
    "field,amount\nsalary,1,000",
    "field,amount",
  ])("CSV 오류를 거부한다", (text) => expect(() => parseCsv(text)).toThrow());
  it("잘못된 JSON 백업을 거부한다", () =>
    expect(() => parseBackup('{"format":"other"}')).toThrow());
});
describe("표준 암호화 백업 기능", () => {
  it("암호화 백업을 원문으로 복원한다", async () => {
    const text = backup([emptyRecord()]);
    expect(
      await decryptBackup(
        await encryptBackup(text, "example-password-1234"),
        "example-password-1234",
      ),
    ).toBe(text);
  });
  it("짧은 비밀번호는 거부한다", async () => {
    await expect(encryptBackup("{}", "short")).rejects.toThrow();
  });
});
