import { confirmed, type Amounts, type FieldKey } from "../domain/model";
export type DocumentRecognition = {
  kind: string;
  year: number | null;
  amounts: Partial<Amounts>;
  warnings: string[];
};
// Only explicit totals and recognized table columns are candidates. No names,
// identifiers, addresses or full source lines are retained in a tax record.
const nums = (s: string) =>
  [...s.matchAll(/(?<![\d.,-])(?:\d{1,3}(?:,\d{3})+|\d+)(?![\d.,])/g)].map(
    (m) => Number(m[0].replaceAll(",", "")),
  );
const compact = (s: string) => s.replace(/\s/g, "");
export function recognizeDocument(text: string): DocumentRecognition {
  const years = [
    ...new Set(
      [...text.matchAll(/(20\d{2})\s*년?\s*귀속/g)].map((m) => Number(m[1])),
    ),
  ];
  // Company forms can omit the printed year in the text layer: employment period
  // is separate from the issuance date, which must never be used as tax year.
  if (!years.length) {
    const periods = [
      ...text.matchAll(/(20\d{2})[.-]01[.-]01\s*[~～-]\s*\1[.-]12[.-]31/g),
    ];
    years.push(...new Set(periods.map((m) => Number(m[1]))));
  }
  const out: DocumentRecognition = {
    kind: "지원 서식 확인 필요",
    year: years.length === 1 ? years[0] : null,
    amounts: {},
    warnings: [],
  };
  const put = (k: FieldKey, n: number) => {
    if (Number.isSafeInteger(n) && n >= 0 && n <= 1e12)
      out.amounts[k] = confirmed(n, "import");
  };
  const pages = text.split(/\f/);
  const company =
    /원천징수|징수의무자|결정세액/.test(compact(text)) && /주\(현\)/.test(text);
  if (company) {
    out.kind = "회사 원천징수영수증";
    const lines = pages[0].split(/\n/);
    const settled = lines.find(
      (l) =>
        /^.*결정세액\s+/.test(l) && nums(l.split("결정세액")[1]).length >= 2,
    );
    if (settled) {
      const ns = nums(settled.split("결정세액")[1]);
      put("assessedNational", ns[0]);
      put("assessedLocal", ns[1]);
    }
    const taxRows = lines.filter((l) =>
      /주\(현\)\s*근무지|종\(전\)\s*근무지/.test(l),
    );
    const pairs = taxRows
      .map((l) => nums(l.split(/근무지/)[1] ?? ""))
      .filter((ns) => ns.length >= 2);
    if (pairs.length) {
      put(
        "prepaidNational",
        pairs.reduce((n, ns) => n + ns[0], 0),
      );
      put(
        "prepaidLocal",
        pairs.reduce((n, ns) => n + ns[1], 0),
      );
    }
    // Total earnings row on page one, not taxable-income column on page two.
    const total = lines.find(
      (l) => /^\s*(?:[⑯\d]+\s*)?계\s+/.test(l) && nums(l).length >= 2,
    );
    if (total) {
      const ns = nums(total);
      if (ns[0] === ns.at(-1)) put("salary", ns.at(-1)!);
    }
    for (const [label, key] of [
      ["국민연금", "nationalPension"],
      ["고용보험", "employment"],
    ] as const) {
      const row = lines.find((l) =>
        compact(l).includes(`${label}(총액/현근무지)`),
      );
      if (row) {
        const ns = nums(row.split(")")[1] ?? "");
        if (ns.length) put(key, ns[0]);
      }
    }
    out.warnings.push(
      "건강보험 총액에 장기요양보험이 포함될 수 있어 회사 자료에서는 두 금액을 자동 분리하지 않습니다. 간소화 자료 또는 급여 내역으로 확인하세요.",
    );
  } else if (/소득.*세액공제.*증명서류/s.test(text)) {
    out.kind = "국세청 간소화 자료";
    const seen = new Set<string>();
    const special = { market: 0, transport: 0, culture: 0 };
    let hasCard = false;
    let duplicateCard = false;
    const blocked = new Set<string>();
    for (const page of pages) {
      const lines = page
        .split(/\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const title = compact(page.slice(0, 220));
      let category = "";
      if (/\[건강보험료\]/.test(title)) category = "health";
      else if (/\[고용보험료\]/.test(title)) category = "employment";
      else if (/\[국민연금보험료\]/.test(title)) category = "nationalPension";
      else if (/\[.*보장성보험/.test(title)) category = "insurance";
      else if (/\[의료비\]/.test(title)) category = "medical";
      else if (/\[연금저축\]/.test(title)) category = "pensionSaving";
      else if (/\[신용카드\]/.test(title)) category = "creditCard";
      else if (/\[직불카드등\]/.test(title)) category = "debitCard";
      else if (
        /\[현금영수증\]/.test(title) &&
        lines.some((l) => compact(l).includes("사용금액집계"))
      )
        category = "cash";
      if (!category || blocked.has(category)) continue;
      // Summary may occur on the last page of a section. Detail pages are ignored.
      let found = false;
      if (["creditCard", "debitCard", "cash"].includes(category)) {
        const header = lines.findIndex(
          (l) =>
            l.startsWith("일반") &&
            l.includes("전통시장") &&
            l.includes("합계금액"),
        );
        if (header >= 0) {
          const ns = nums(lines[header + 1] ?? "");
          const expected = category === "cash" ? 6 : 5;
          if (
            ns.length === expected &&
            ns.slice(0, -1).reduce((a, b) => a + b, 0) === ns.at(-1)
          ) {
            if (seen.has(category)) {
              duplicateCard = true;
              blocked.add(category);
              out.warnings.push(
                "동일 결제수단의 집계가 여러 번 나옵니다. 여러 사람·중복 자료인지 확인하세요.",
              );
              delete out.amounts[category as FieldKey];
              continue;
            }
            put(category as FieldKey, ns[0]);
            special.market += ns[1];
            special.transport += ns[2];
            special.culture += ns[3];
            hasCard = true;
            found = true;
            if (category === "cash" && ns[4])
              out.warnings.push(
                "현금영수증의 주택임차료는 월세 세액공제와 중복될 수 있어 자동 반영하지 않았습니다.",
              );
          }
        }
      } else {
        const labels =
          category === "insurance" || category === "medical"
            ? ["인별합계금액"]
            : category === "pensionSaving"
              ? ["순납입금액합계"]
              : category === "employment"
                ? ["합계"]
                : ["총합계"];
        const row = lines.find((l) =>
          labels.some((label) => compact(l).startsWith(label)),
        );
        if (row) {
          const ns = nums(row);
          if (ns.length === 1) {
            if (seen.has(category)) {
              blocked.add(category);
              if (category === "health") delete out.amounts.longTerm;
              delete out.amounts[category as FieldKey];
              out.warnings.push(
                "인별 합계가 여러 개여서 합산하지 않았습니다. 부양가족 자격과 중복 자료를 확인하세요.",
              );
              continue;
            }
            put(category as FieldKey, ns[0]);
            found = true;
          }
        }
        if (category === "health" && found) {
          const row = lines.find(
            (l) => l.startsWith("합계") && !l.startsWith("총합계"),
          );
          const ns = nums(row ?? "");
          if (
            ns.length === 4 &&
            ns.reduce((a, b) => a + b, 0) === out.amounts.health?.amount
          ) {
            put("health", ns[0] + ns[2]);
            put("longTerm", ns[1] + ns[3]);
          } else {
            delete out.amounts.health;
            out.warnings.push(
              "건강보험과 장기요양보험의 분리 금액을 확인해 주세요.",
            );
          }
        }
      }
      if (found) seen.add(category);
    }
    if (hasCard && !duplicateCard)
      for (const key of ["market", "transport", "culture"] as const)
        put(key, special[key]);
    out.warnings.push(
      "간소화 금액은 공제 자격을 보장하지 않습니다. 보험료 고지금액과 실제 급여 공제액이 다르면 회사에 확인하세요.",
    );
  }
  if (!out.year)
    out.warnings.push(
      "문서에서 귀속연도를 확정하지 못했습니다. 발급일과 귀속연도는 다를 수 있으니 선택 연도를 직접 확인하세요.",
    );
  if (!Object.keys(out.amounts).length)
    out.warnings.push(
      "지원 항목을 찾지 못했습니다. 원문을 확인하거나 단계별로 직접 입력해 주세요.",
    );
  return out;
}
