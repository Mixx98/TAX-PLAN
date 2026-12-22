import { describe, expect, it } from "vitest";
import { koreanWon } from "../src/domain/format";
import { resumeInputStep } from "../src/domain/inputFlow";
import { confirmed, emptyRecord, fields } from "../src/domain/model";
describe("금액을 한글로 읽기", () => {
  it.each([
    [0, "영 원"],
    [1, "일 원"],
    [10, "십 원"],
    [105, "백오 원"],
    [10000, "일만 원"],
    [50000000, "오천만 원"],
    [123456789, "일억 이천삼백사십오만 육천칠백팔십구 원"],
    [1000000000000, "일조 원"],
  ])("%s원을 %s으로 읽는다", (n, expected) =>
    expect(koreanWon(Number(n))).toBe(expected),
  );
  it.each([-1, 1.5, Number.NaN, 1000000000001])(
    "지원 범위를 벗어난 금액을 거부한다",
    (n) => expect(() => koreanWon(n)).toThrow(),
  );
});
describe("파일 불러오기 이후 입력 단계 복원", () => {
  it("건너뛴 이전 항목으로 초기화하지 않고 현재 단계를 유지한다", () =>
    expect(resumeInputStep(emptyRecord().amounts, 8)).toBe(8));
  it("현재 항목이 불러오기로 채워졌으면 다음 미입력 항목으로 간다", () => {
    const { amounts } = emptyRecord();
    amounts.pensionSaving = confirmed(10000, "import");
    expect(resumeInputStep(amounts, 7)).toBe(8);
  });
  it("최종 검토 중 자료를 추가해도 최종 검토로 돌아온다", () =>
    expect(resumeInputStep(emptyRecord().amounts, fields.length)).toBe(
      fields.length,
    ));
  it("값을 모두 불러왔으면 전체 검토로 이동한다", () => {
    const { amounts } = emptyRecord();
    for (const [key] of fields) amounts[key] = confirmed(0, "import");
    expect(resumeInputStep(amounts, null)).toBe(fields.length);
  });
  it.each([-1, 100, NaN, 1.5])(
    "잘못 저장된 위치는 첫 미입력 항목으로 복구한다",
    (saved) => expect(resumeInputStep(emptyRecord().amounts, saved)).toBe(0),
  );
});
