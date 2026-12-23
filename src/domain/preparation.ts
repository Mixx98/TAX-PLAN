import { fields, value, type Amounts, type FieldKey } from "./model";
import { getLimitRules } from "../rules/limits";
export function pensionRoom(a: Amounts, year: number) {
  const rules = getLimitRules(year);
  if (!rules) return null;
  const saving = value(a.pensionSaving),
    irp = value(a.irp);
  if (saving === null || irp === null)
    return {
      saving,
      irp,
      used: null,
      combinedRemaining: null,
      savingRemaining: null,
      irpRemaining: null,
    };
  // Pension-saving deposits above their own cap cannot consume the IRP allowance.
  const used = Math.min(rules.pensionSaving, saving) + irp;
  const combinedRemaining = Math.max(0, rules.pensionCombined - used);
  return {
    saving,
    irp,
    used: Math.min(used, rules.pensionCombined),
    combinedRemaining,
    savingRemaining: Math.min(
      Math.max(0, rules.pensionSaving - saving),
      combinedRemaining,
    ),
    irpRemaining: combinedRemaining,
  };
}
export function insuranceRoom(a: Amounts, year: number) {
  const cap = getLimitRules(year)?.insurance;
  if (cap == null) return null;
  const current = value(a.insurance);
  return {
    current,
    cap,
    remaining: current === null ? null : Math.max(0, cap - current),
  };
}
const preparationGroups: {
  title: string;
  keys: FieldKey[];
  document: string;
  detail: string;
}[] = [
  {
    title: "회사 소득·원천징수 자료",
    keys: [
      "salary",
      "prepaidNational",
      "prepaidLocal",
      "assessedNational",
      "assessedLocal",
    ],
    document: "합산된 원천징수영수증 또는 연간 급여 내역",
    detail:
      "이전 직장이 있다면 이전 직장 자료도 확인하세요. 총급여와 기납부세액은 간소화 자료에 없을 수 있어요. 아직 정산 전이라 결정세액이 없다면 나중에 확인해도 괜찮아요.",
  },
  {
    title: "의료비와 실손보험",
    keys: ["medical", "reimbursement"],
    document: "의료비 납입확인서와 실손보험금 지급 내역",
    detail:
      "이미 낸 의료비의 누락 영수증을 확인하고, 돌려받은 실손보험금은 별도로 대조하세요.",
  },
  {
    title: "사회보험 납입 내역",
    keys: ["nationalPension", "health", "longTerm", "employment"],
    document: "회사 급여 공제 내역·보험료 납입확인서",
    detail:
      "간소화 고지액과 실제 급여에서 공제된 본인 부담금이 다를 수 있어요.",
  },
  {
    title: "연금저축·IRP 납입 내역",
    keys: ["pensionSaving", "irp"],
    document: "본인 연금계좌의 연간 납입확인서",
    detail:
      "이미 납입한 금액부터 확인하세요. 퇴직금 이체·계좌 이전·ISA 전환·다른 퇴직연금 자기부담금은 별도 확인이 필요해요.",
  },
  {
    title: "주거 관련 증빙",
    keys: ["rent", "housingSaving", "leaseLoan", "mortgage"],
    document: "임대차계약서·이체 내역·금융기관 증명서",
    detail:
      "무주택 여부와 소득·주택·대출 조건에 따라 적용 여부가 달라요. 해당하지 않는 항목은 ‘해당 없음’으로 정리하세요.",
  },
  {
    title: "보험·교육 관련 증빙",
    keys: ["insurance", "education"],
    document: "보험료·교육비 납입증명서",
    detail:
      "이미 낸 비용과 공제대상자의 자격을 확인하세요. 지원금이나 중복 신청 여부도 대조하세요.",
  },
  {
    title: "결제수단별 사용 내역",
    keys: ["creditCard", "debitCard", "cash", "market", "transport", "culture"],
    document: "간소화 자료의 결제수단별 집계",
    detail:
      "전통시장·교통·문화비를 일반 사용액에 중복 입력하지 마세요. 한도를 채우기 위한 추가 소비는 필요하지 않아요.",
  },
  {
    title: "기부·감면 증빙",
    keys: ["donation", "hometown", "political", "specialDonation", "reduction"],
    document: "적격 기부 영수증·회사 감면 확인 자료",
    detail:
      "기존에 기부하거나 적용받은 항목부터 확인하세요. 새 기부나 지출을 권하는 안내가 아니에요.",
  },
];
export function preparationItems(a: Amounts) {
  return preparationGroups
    .map((group) => ({
      ...group,
      missing: group.keys.filter((key) => a[key].status === "unknown"),
      active: group.keys.filter((key) => (value(a[key]) ?? 0) > 0),
    }))
    .filter((group) => group.missing.length || group.active.length)
    .sort(
      (a, b) => Number(b.missing.length > 0) - Number(a.missing.length > 0),
    );
}
export const labelFor = (key: FieldKey) =>
  fields.find(([id]) => id === key)![1];
