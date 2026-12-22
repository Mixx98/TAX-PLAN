import { describe, expect, it } from "vitest";
import { recognizeDocument } from "../src/adapters/recognize";
const header = (type: string) =>
  `2025년 귀속 소득 · 세액공제증명서류 [${type}]\n`;
const card = (type: string, amounts = "1,000 200 300 400 1,900") =>
  header(type) + `일반 전통시장 대중교통 문화체육 합계금액\n${amounts}`;
describe("실제 서식 구조의 가상 간소화 자료", () => {
  it("카드 일반 사용액과 결제수단별 특별 사용액을 중복 없이 구분한다", () => {
    const r = recognizeDocument(card("신용카드") + "\f" + card("직불카드 등"));
    expect(r.year).toBe(2025);
    expect(r.amounts.creditCard?.amount).toBe(1000);
    expect(r.amounts.debitCard?.amount).toBe(1000);
    expect(r.amounts.market?.amount).toBe(400);
    expect(r.amounts.transport?.amount).toBe(600);
    expect(r.amounts.culture?.amount).toBe(800);
  });
  it("카드 합계가 맞지 않으면 추측하지 않는다", () => {
    expect(
      recognizeDocument(card("신용카드", "1,000 200 300 400 2,000")).amounts,
    ).toEqual({});
  });
  it("같은 결제수단을 중복 인식하면 본 금액과 특별 사용액을 반영하지 않는다", () => {
    const r = recognizeDocument(card("신용카드") + "\f" + card("신용카드"));
    expect(r.amounts).toEqual({});
  });
  it("건강·장기요양을 합계의 네 열에서 분리한다", () => {
    const r = recognizeDocument(
      header("건강보험료") + "합계 1,000 200 300 40\n총합계 1,540",
    );
    expect(r.amounts.health?.amount).toBe(1300);
    expect(r.amounts.longTerm?.amount).toBe(240);
  });
  it("의료비 세부 합계를 다시 더하지 않고 인별 총합계만 읽는다", () => {
    const r = recognizeDocument(
      header("의료비") +
        "의료비 인별합계금액 50,000\n안경구입비 인별합계금액 10,000\n인별합계금액 60,000",
    );
    expect(r.amounts.medical?.amount).toBe(60000);
  });
  it("보험 세부 페이지는 건너뛰고 마지막 인별합계만 읽는다", () => {
    const page = header("보장성 보험, 장애인전용보장성보험");
    expect(
      recognizeDocument(
        page + "보험사 납입금액 1,000\f" + page + "인별합계금액 20,000",
      ).amounts.insurance?.amount,
    ).toBe(20000);
  });
  it("현금영수증 주택임차료를 월세로 추정하지 않는다", () => {
    const r = recognizeDocument(
      header("현금영수증") +
        "사용금액집계\n일반 전통시장 대중교통 문화체육 주택임차료 합계금액\n1,000 200 300 400 500 2,400",
    );
    expect(r.amounts.cash?.amount).toBe(1000);
    expect(r.amounts.rent).toBeUndefined();
  });
  it("복수 인별합계는 공제 자격을 추측하여 더하지 않는다", () => {
    const p = header("의료비") + "인별합계금액 10,000";
    expect(recognizeDocument(p + "\f" + p).amounts.medical).toBeUndefined();
  });
  it("발급일은 귀속연도로 간주하지 않고 개인정보는 반환하지 않는다", () => {
    const r = recognizeDocument("2026년 02월 발급\n가상 사용자 000000-0000000");
    expect(r.year).toBeNull();
    expect(JSON.stringify(r)).not.toContain("000000-0000000");
  });
});
describe("회사 원천징수영수증", () => {
  it("정산의 두 세금 열, 이전·현재 직장 기납부세액을 구분한다", () => {
    const r = recognizeDocument(
      `징수의무자\n2025.01.01 ~ 2025.12.31\n계 50,000,000 50,000,000\n결정세액 2,000,000 200,000\n종(전) 근무지 1,000,000 100,000\n주(현) 근무지 1,200,000 120,000\n국민연금(총액/현근무지) 2,000,000 / 2,000,000\n건강보험(총액/현근무지) 1,200,000 / 1,200,000`,
    );
    expect(r.year).toBe(2025);
    expect(r.amounts.salary?.amount).toBe(50000000);
    expect(r.amounts.assessedNational?.amount).toBe(2000000);
    expect(r.amounts.assessedLocal?.amount).toBe(200000);
    expect(r.amounts.prepaidNational?.amount).toBe(2200000);
    expect(r.amounts.prepaidLocal?.amount).toBe(220000);
    expect(r.amounts.health).toBeUndefined();
  });
});
