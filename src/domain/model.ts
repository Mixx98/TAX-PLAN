import { benefitIds } from "./benefitIds";
import { z } from "zod";

export const groups = {
  income: "소득과 원천징수",
  insurance: "사회보험",
  pension: "연금계좌",
  spending: "카드와 소비",
  housing: "주거",
  care: "의료·보험·교육",
  donation: "기부와 감면",
  settlement: "영수증의 결정세액",
} as const;
export const fields = [
  ["salary", "총급여 (비과세 제외·이전 직장 합산)", "income"],
  ["prepaidNational", "기납부 소득세", "income"],
  ["prepaidLocal", "기납부 지방소득세", "income"],
  ["nationalPension", "국민연금 본인 부담금", "insurance"],
  ["health", "건강보험 본인 부담금", "insurance"],
  ["longTerm", "장기요양보험 본인 부담금", "insurance"],
  ["employment", "고용보험 본인 부담금", "insurance"],
  ["pensionSaving", "연금저축 공제대상 납입액", "pension"],
  ["irp", "IRP 본인 추가 납입액", "pension"],
  ["creditCard", "일반 신용카드", "spending"],
  ["debitCard", "일반 체크카드", "spending"],
  ["cash", "일반 현금영수증", "spending"],
  ["market", "전통시장 (일반 사용액 제외)", "spending"],
  ["transport", "대중교통 (일반 사용액 제외)", "spending"],
  ["culture", "문화·체육비 (일반 사용액 제외)", "spending"],
  ["rent", "월세", "housing"],
  ["housingSaving", "주택청약", "housing"],
  ["leaseLoan", "전세대출 원리금", "housing"],
  ["mortgage", "주택담보대출 이자", "housing"],
  ["medical", "의료비 (안경 포함)", "care"],
  ["reimbursement", "실손보험 수령액", "care"],
  ["insurance", "보장성보험료", "care"],
  ["education", "교육비", "care"],
  ["donation", "일반기부금", "donation"],
  ["hometown", "고향사랑기부금", "donation"],
  ["political", "정치자금기부금", "donation"],
  ["specialDonation", "특례·이월기부금", "donation"],
  ["reduction", "감면·혼인·자녀 공제 (확인 금액)", "donation"],
  ["assessedNational", "영수증의 결정 소득세", "settlement"],
  ["assessedLocal", "영수증의 결정 지방소득세", "settlement"],
] as const;
export type FieldKey = (typeof fields)[number][0];
export type GroupKey = keyof typeof groups;
export const moneySchema = z
  .discriminatedUnion("status", [
    z
      .object({
        status: z.literal("unknown"),
        amount: z.null(),
        source: z.enum(["manual", "import"]),
      })
      .strict(),
    z
      .object({
        status: z.literal("notApplicable"),
        amount: z.literal(0),
        source: z.enum(["manual", "import"]),
      })
      .strict(),
    z
      .object({
        status: z.literal("confirmed"),
        amount: z.number().int().min(0).max(1_000_000_000_000),
        source: z.enum(["manual", "import", "skipped"]),
      })
      .strict(),
  ])
  .superRefine((money, ctx) => {
    if (money.source === "skipped" && money.amount !== 0)
      ctx.addIssue({
        code: "custom",
        message: "건너뛴 금액은 0원이어야 합니다.",
      });
  });
export type Money = z.infer<typeof moneySchema>;
const amountShape = Object.fromEntries(
  fields.map(([key]) => [key, moneySchema]),
) as Record<FieldKey, typeof moneySchema>;
export const amountsSchema = z.object(amountShape).strict();
export type Amounts = z.infer<typeof amountsSchema>;
const monthlySchema = z
  .object({
    month: z.number().int().min(1).max(12),
    amount: z.number().int().min(0).max(1_000_000_000_000),
    category: z.enum([
      "creditCard",
      "debitCard",
      "cash",
      "market",
      "transport",
      "culture",
    ]),
  })
  .strict();
export const benefitChecksSchema = z
  .object({
    reviewedBenefits: z
      .array(z.enum(benefitIds))
      .max(benefitIds.length)
      .refine((ids) => new Set(ids).size === ids.length)
      .optional(),
    pension: z.boolean().optional(),
    insurance: z.boolean().optional(),
    cards: z.boolean().optional(),
    donations: z.boolean().optional(),
    children: z
      .union([z.literal(0), z.literal(1), z.literal(2)])
      .nullable()
      .optional(),
    cultureCredit: z
      .number()
      .int()
      .min(0)
      .max(1_000_000_000_000)
      .nullable()
      .optional(),
    cardExtra: z.boolean().optional(),
    donationKind: z
      .enum(["unknown", "nonreligious", "religious", "mixed"])
      .optional(),
  })
  .strict();
export type BenefitChecks = z.infer<typeof benefitChecksSchema>;
export const recordSchema = z
  .object({
    schemaVersion: z.literal(1),
    year: z.number().int().min(2020).max(2100),
    updatedAt: z.string().datetime(),
    amounts: amountsSchema,
    benefitChecks: benefitChecksSchema.optional(),
    checklist: z.array(z.string().max(100)).max(50),
    monthly: z.array(monthlySchema).max(1000),
    scenarios: z
      .array(
        z.object({
          id: z.string().max(100),
          name: z.string().min(1).max(60),
          amounts: amountsSchema,
        }),
      )
      .max(20),
  })
  .strict()
  .superRefine((record, context) => {
    const monthlyKeys = record.monthly.map((m) => `${m.month}-${m.category}`);
    if (new Set(monthlyKeys).size !== monthlyKeys.length)
      context.addIssue({
        code: "custom",
        message: "같은 월·소비 분류가 중복되었습니다.",
      });
    if (new Set(record.checklist).size !== record.checklist.length)
      context.addIssue({
        code: "custom",
        message: "체크리스트가 중복되었습니다.",
      });
    const ids = record.scenarios.map((s) => s.id);
    if (new Set(ids).size !== ids.length)
      context.addIssue({
        code: "custom",
        message: "시나리오 ID가 중복되었습니다.",
      });
  });
export type TaxRecord = z.infer<typeof recordSchema>;
export const backupSchema = z
  .object({
    format: z.literal("TAX-PLAN"),
    version: z.literal(1),
    records: z.array(recordSchema).max(81),
  })
  .strict()
  .superRefine((value, ctx) => {
    if (new Set(value.records.map((r) => r.year)).size !== value.records.length)
      ctx.addIssue({ code: "custom", message: "귀속연도가 중복되었습니다." });
  });
export function emptyRecord(year = 2026): TaxRecord {
  return {
    schemaVersion: 1,
    year,
    updatedAt: new Date().toISOString(),
    amounts: Object.fromEntries(
      fields.map(([key]) => [
        key,
        { status: "unknown", amount: null, source: "manual" },
      ]),
    ) as Amounts,
    monthly: [],
    checklist: [],
    scenarios: [],
  };
}
export function confirmed(
  amount: number,
  source: Money["source"] = "manual",
): Money {
  return moneySchema.parse({ status: "confirmed", amount, source });
}
export function value(m: Money): number | null {
  return m.status === "unknown" ? null : m.amount;
}
export function completion(a: Amounts) {
  return Math.round(
    (fields.filter(([k]) => a[k].status !== "unknown").length / fields.length) *
      100,
  );
}
export const won = (n: number | null | undefined) =>
  n == null ? "미입력" : `${n.toLocaleString("ko-KR")}원`;
export function demoRecord(year = 2026): TaxRecord {
  const r = emptyRecord(year);
  for (const [key] of fields) r.amounts[key] = confirmed(0);
  Object.assign(r.amounts, {
    salary: confirmed(50_000_000),
    prepaidNational: confirmed(2_800_000),
    prepaidLocal: confirmed(280_000),
    nationalPension: confirmed(2_250_000),
    health: confirmed(1_770_000),
    pensionSaving: confirmed(2_000_000),
    creditCard: confirmed(15_000_000),
    assessedNational: confirmed(2_100_000),
    assessedLocal: confirmed(210_000),
  });
  r.monthly = Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    category: "creditCard" as const,
    amount: 900_000 + (i % 4) * 150_000,
  }));
  return r;
}
