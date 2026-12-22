import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { emptyRecord, fields } from "../src/domain/model";
import { excelReport, parseExcel } from "../src/adapters/files";
function book(rows: unknown[][], formula = false) {
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  if (formula) sheet.B2 = { t: "n", v: 100, f: "50+50" };
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, "자료");
  return XLSX.write(workbook, {
    type: "array",
    bookType: "xlsx",
  }) as ArrayBuffer;
}
describe("Excel 템플릿과 보고서", () => {
  it("숫자 0을 보존한다", async () =>
    expect(
      (
        await parseExcel(
          book([
            ["field", "amount"],
            ["salary", 0],
          ]),
        )
      ).salary?.amount,
    ).toBe(0));
  it("중복 열·알 수 없는 항목을 거부한다", async () => {
    await expect(
      parseExcel(
        book([
          ["field", "amount"],
          ["salary", 1],
          ["salary", 2],
        ]),
      ),
    ).rejects.toThrow();
    await expect(
      parseExcel(
        book([
          ["field", "amount"],
          ["other", 2],
        ]),
      ),
    ).rejects.toThrow();
  });
  it("수식 셀을 거부한다", async () => {
    await expect(
      parseExcel(
        book(
          [
            ["field", "amount"],
            ["salary", 100],
          ],
          true,
        ),
      ),
    ).rejects.toThrow("수식");
  });
  it("보고서에 모든 입력 항목과 규칙을 내보낸다", async () => {
    const data = await excelReport(emptyRecord());
    const workbook = XLSX.read(data);
    const rows = XLSX.utils.sheet_to_json<unknown[]>(
      workbook.Sheets[workbook.SheetNames[0]],
      { header: 1 },
    );
    expect(rows).toHaveLength(fields.length + 6);
    expect(rows[2]).toEqual(["규칙", "2026-preview.1"]);
  });
});
