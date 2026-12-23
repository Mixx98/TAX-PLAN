/** Verified ordinary cases only. Sources and exclusions: docs/tax-sources.md. */
const ordinary2025 = {
  salaryBoundary: 70_000_000,
  thresholdRate: 0.25,
  creditRate: 15,
  cashRate: 30,
  specialRate: 40,
  basicLow: 3_000_000,
  basicHigh: 2_500_000,
  childLow: 0,
  childHigh: 0,
  extraLow: 3_000_000,
  extraHigh: 2_000_000,
  hometownCap: 20_000_000,
  hometownMiddleRate: 0.15,
  generalNonreligiousRate: 0.3,
  generalReligiousRate: 0.1,
} as const;
const ordinary2026 = {
  salaryBoundary: 70_000_000,
  thresholdRate: 0.25,
  creditRate: 15,
  cashRate: 30,
  specialRate: 40,
  basicLow: 3_000_000,
  basicHigh: 2_500_000,
  childLow: 500_000,
  childHigh: 250_000,
  extraLow: 3_000_000,
  extraHigh: 2_000_000,
  hometownCap: 20_000_000,
  hometownMiddleRate: 0.4,
  generalNonreligiousRate: 0.3,
  generalReligiousRate: 0.1,
} as const;
export const benefitRules = (year: number) =>
  year === 2025 ? ordinary2025 : year === 2026 ? ordinary2026 : null;
