import {
  backupSchema,
  fields,
  confirmed,
  type Amounts,
  type TaxRecord,
  won,
} from "../domain/model";
import { getRules } from "../rules";
export function download(
  name: string,
  data: BlobPart,
  type = "application/json",
) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function backup(records: TaxRecord[]) {
  return JSON.stringify(
    backupSchema.parse({ format: "TAX-PLAN", version: 1, records }),
    null,
    2,
  );
}
export function parseBackup(text: string) {
  return backupSchema.parse(JSON.parse(text)).records;
}
export function parseCsv(text: string): Partial<Amounts> {
  const lines = text
    .replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/);
  if (lines[0] !== "field,amount")
    throw new Error("첫 행은 field,amount여야 합니다. 템플릿을 사용하세요.");
  const result: Partial<Amounts> = {};
  for (const [index, line] of lines.slice(1).entries()) {
    const [key, raw, ...extra] = line.split(",");
    if (
      extra.length ||
      !fields.some(([k]) => k === key) ||
      !/^\d+$/.test(raw ?? "")
    )
      throw new Error(
        `${index + 2}행: 항목 또는 금액 형식이 올바르지 않습니다.`,
      );
    if (key in result) throw new Error(`${index + 2}행: 중복 항목 ${key}`);
    result[key as keyof Amounts] = confirmed(Number(raw), "import");
  }
  if (!Object.keys(result).length) throw new Error("가져올 금액이 없습니다.");
  return result;
}
export function csvTemplate() {
  return "field,amount\nsalary,50000000\nprepaidNational,2800000\nprepaidLocal,280000";
}
export function csvReport(r: TaxRecord) {
  return (
    "\uFEFF항목,상태,금액\n" +
    fields
      .map(
        ([k, label]) =>
          `${label},${r.amounts[k].status},${r.amounts[k].amount ?? ""}`,
      )
      .join("\n")
  );
}
export async function extractPdf(file: File) {
  const pdfjs = await import("pdfjs-dist");
  const worker = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  const task = pdfjs.getDocument({ data: await file.arrayBuffer() });
  const pdf = await task.promise;
  try {
    if (pdf.numPages > 100) throw new Error("100쪽 이하 문서만 지원합니다.");
    const pages = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const content = await (await pdf.getPage(p)).getTextContent();
      const rows = new Map<number, { x: number; text: string }[]>();
      for (const item of content.items) {
        if (!("str" in item)) continue;
        const y =
          [...rows.keys()].find((y) => Math.abs(y - item.transform[5]) < 2) ??
          item.transform[5];
        const row = rows.get(y) ?? [];
        row.push({ x: item.transform[4], text: item.str });
        rows.set(y, row);
      }
      pages.push(
        [...rows.entries()]
          .sort(([a], [b]) => b - a)
          .map(([, row]) =>
            row
              .sort((a, b) => a.x - b.x)
              .map((i) => i.text)
              .join(" "),
          )
          .join("\n"),
      );
    }
    const text = pages.join("\f");
    if (!text.trim())
      throw new Error("텍스트를 읽을 수 없습니다. 스캔본은 수동 입력하세요.");
    return text;
  } finally {
    await task.destroy();
  }
}
export function summarizeRecord(r: TaxRecord) {
  return fields.map(([key, label]) => ({
    label,
    status: r.amounts[key].status,
    amount: won(r.amounts[key].amount),
  }));
}
export async function parseExcel(data: ArrayBuffer): Promise<Partial<Amounts>> {
  const XLSX = await import("xlsx");
  const workbook = XLSX.read(data, {
    type: "array",
    cellFormula: true,
    cellHTML: false,
  });
  const first = workbook.Sheets[workbook.SheetNames[0]];
  if (!first) throw new Error("첫 시트가 없습니다.");
  if (
    Object.values(first).some(
      (cell) => cell && typeof cell === "object" && "f" in cell,
    )
  )
    throw new Error(
      "수식이 포함된 셀은 지원하지 않습니다. 금액 값만 입력하세요.",
    );
  const rows = XLSX.utils.sheet_to_json<unknown[]>(first, {
    header: 1,
    defval: "",
  });
  if (rows.length > 1000) throw new Error("1000행 이하 자료만 지원합니다.");
  if (rows.some((row) => row.length > 2))
    throw new Error("field, amount 두 열만 지원합니다.");
  return parseCsv(
    rows.map((row) => row.map((x) => String(x)).join(",")).join("\n"),
  );
}
export async function excelReport(record: TaxRecord) {
  const XLSX = await import("xlsx");
  const rows: (string | number)[][] = [
    ["TAX PLAN · 입력 자료 보고서", record.year],
    ["작성일", new Date().toISOString()],
    ["규칙", getRules(record.year)?.version ?? "미지원"],
    ["검증 상태", "부분 확인 · 자동 세액 계산 미지원"],
    ["자동 예상세액", "미지원 · 입력한 영수증 기준"],
    ["항목", "상태", "금액"],
    ...fields.map(([key, label]) => [
      label,
      record.amounts[key].status,
      record.amounts[key].amount ?? "미입력",
    ]),
  ];
  const workbook = XLSX.utils.book_new();
  // All textual cells are generated labels or controlled enums, not user formulas.
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet(rows),
    "입력 자료",
  );
  return XLSX.write(workbook, {
    type: "array",
    bookType: "xlsx",
  }) as ArrayBuffer;
}
