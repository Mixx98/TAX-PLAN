import { type Amounts, type BenefitChecks, type FieldKey } from "./model";
import { type BenefitId } from "./benefitIds";
export const coverageGroups = [
  "소비·문화",
  "의료·교육",
  "주거",
  "연금·사회보험",
  "가족·감면",
  "기부·기타",
] as const;
export type CoverageItem = {
  id: BenefitId;
  group: (typeof coverageGroups)[number];
  title: string;
  kind: string;
  keys: FieldKey[];
  description: string;
  conditions: string[];
  documents: string;
  detailTab?: "cards" | "donations" | "accounts";
};
export const coverageItems: CoverageItem[] = [
  {
    id: "culture",
    group: "소비·문화",
    title: "문화·체육비",
    kind: "소득공제 · 카드 합산",
    keys: ["culture"],
    description:
      "도서·신문·공연·영화·박물관·미술관, 적격 수영장·헬스장 시설이용료",
    conditions: [
      "총급여 7천만원 이하의 적격 문화체육 사용분에는 30% 공제율을 적용해요. 사용액의 30%가 그대로 환급되는 것은 아니에요.",
      "수영장·체력단련장은 2025년 7월 1일 이후 적격 시설이용료부터예요. 강습비·회원권 등 제외 비용을 구분하세요.",
      "총급여 25% 사용 기준과 카드 합산 기본·추가 한도를 함께 적용해요. 문화비만의 독립 한도가 따로 생기는 것은 아니에요.",
    ],
    documents: "간소화 문화체육 집계, 공제대상 사업자 영수증과 시설이용료 내역",
    detailTab: "cards",
  },
  {
    id: "cards",
    group: "소비·문화",
    title: "신용·체크카드·현금영수증",
    kind: "소득공제",
    keys: ["creditCard", "debitCard", "cash"],
    description: "결제수단별 일반 사용액을 합산해 공제해요.",
    conditions: [
      "근로기간의 공제대상 사용액과 총급여 25% 기준을 확인하세요.",
      "세금·보험료·해외 사용액 등 제외 지출과 특별 사용분의 중복을 빼세요. 가족 사용분의 소득·관계 조건도 확인해야 해요.",
    ],
    documents: "카드·현금영수증 사용금액 확인서",
    detailTab: "cards",
  },
  {
    id: "marketTransport",
    group: "소비·문화",
    title: "전통시장·대중교통",
    kind: "소득공제 · 카드 합산",
    keys: ["market", "transport"],
    description: "일반 결제액과 구분하는 특별 사용분이에요.",
    conditions: [
      "적격 사용분에 40% 공제율을 적용하며 기본 한도 초과 시 추가 한도를 함께 봐요.",
      "일반 사용액에 같은 금액을 다시 넣지 마세요. 교통수단과 시장의 공제대상 여부를 확인하세요.",
    ],
    documents: "간소화 전통시장·대중교통 집계",
    detailTab: "cards",
  },
  {
    id: "medical",
    group: "의료·교육",
    title: "의료비·안경·산후조리비",
    kind: "세액공제",
    keys: ["medical", "reimbursement"],
    description: "실제로 부담한 적격 의료비와 빠진 영수증을 확인하세요.",
    conditions: [
      "실손보험금·본인부담상한제 환급금·지원금으로 보전받은 비용을 빼야 해요. 실손 수령연도보다 원인이 된 의료비 지출연도를 확인하세요.",
      "총급여 3% 기준을 적용하며 일반 부양가족, 본인·고령자·어린 자녀·장애인·산정특례자·난임 등은 한도나 공제율이 달라요.",
      "시력보정용 안경·콘택트렌즈, 산후조리원, 장애인 보장구 등은 별도 요건과 증빙을 확인하세요. 미용·성형 등 제외 비용도 있어요.",
    ],
    documents: "의료비 영수증·실손 지급 내역·누락된 안경/조리원 등 증빙",
  },
  {
    id: "education",
    group: "의료·교육",
    title: "교육비·학자금대출 상환",
    kind: "세액공제",
    keys: ["education"],
    description: "본인·자녀·장애인 특수교육 등 대상별로 나눠 확인해요.",
    conditions: [
      "본인 교육과 부양가족 교육, 학생 단계에 따라 한도가 달라요. 본인 대학원·적격 직업훈련과 학자금대출 상환도 확인하세요.",
      "장학금·회사 지원금·이미 공제받은 학자금 등 중복을 제외하세요. 취학 전 학원/체육시설, 교복·체험학습·시험료 등은 귀속연도의 세부 요건을 확인하세요.",
      "학자금대출은 대출받은 본인의 적격 상환액과 기존 공제 이력을 확인하세요. 대출로 납부한 등록금과 상환액을 중복 공제하지 않아요.",
    ],
    documents: "교육비 납입증명서·학자금대출 상환증명서·지원금 내역",
  },
  {
    id: "insurance",
    group: "의료·교육",
    title: "보장성·장애인전용 보험료",
    kind: "세액공제",
    keys: ["insurance"],
    description: "일반 보장성보험과 장애인전용보험을 구분해요.",
    conditions: [
      "피보험자의 기본공제 자격과 근로기간 납입액을 확인하세요. 저축성보험은 별개예요.",
      "장애인전용 보장성보험은 일반 보장성보험과 다른 공제율·별도 한도를 확인해야 해요. 합친 총액을 일반 보험 한도에 그대로 넣지 마세요.",
    ],
    documents: "보험료 납입증명서·장애인전용 여부",
    detailTab: "accounts",
  },
  {
    id: "rent",
    group: "주거",
    title: "월세",
    kind: "세액공제",
    keys: ["rent"],
    description: "임대차계약과 실제 월세 이체 내역을 확인하세요.",
    conditions: [
      "귀속연도의 총급여·종합소득, 무주택 세대, 세대주/배우자/세대원 자격, 주택 규모·가액 조건을 확인하세요.",
      "주민등록 주소와 계약 주소, 계약자와 지급자, 함께 공제받는 가족 여부를 확인하세요. 월세 세액공제와 같은 금액의 현금영수증 소득공제를 중복 적용하지 않아요.",
    ],
    documents: "임대차계약서·주민등록등본·월세 지급 증빙",
  },
  {
    id: "housingSaving",
    group: "주거",
    title: "주택청약저축",
    kind: "소득공제",
    keys: ["housingSaving"],
    description: "납입 사실 외에 무주택·소득·세대 조건도 확인해요.",
    conditions: [
      "귀속연도의 소득, 무주택 세대, 세대주 또는 배우자 조건과 적격 저축인지 확인하세요.",
      "무주택확인서 제출, 중도 해지 추징 여부, 주택임차차입금과의 합산 한도를 확인하세요.",
    ],
    documents: "주택마련저축 납입증명서·무주택확인서",
  },
  {
    id: "leaseLoan",
    group: "주거",
    title: "전세대출 원리금",
    kind: "소득공제",
    keys: ["leaseLoan"],
    description: "주택임차차입금 원리금 상환액을 확인해요.",
    conditions: [
      "무주택 세대, 주택 규모, 세대주/세대원 조건과 차입·입주 시기를 확인하세요.",
      "금융기관 차입과 개인 차입은 조건이 달라요. 청약저축과 공유하는 공제 한도 및 적격 지급방식도 확인하세요.",
    ],
    documents: "주택자금 상환증명서·계약서·등본",
  },
  {
    id: "mortgage",
    group: "주거",
    title: "주택담보대출 이자",
    kind: "소득공제",
    keys: ["mortgage"],
    description: "장기주택저당차입금의 적격 이자상환액을 확인해요.",
    conditions: [
      "취득·차입 시기, 주택 가액, 보유 주택 수, 소유자와 채무자가 일치하는지 확인하세요.",
      "대출 기간·고정금리·비거치식 상환 등에 따라 한도가 달라요. 원금 상환액 전체를 이자 공제로 넣지 마세요.",
    ],
    documents: "장기주택저당차입금 이자상환증명서·등기/대출 서류",
  },
  {
    id: "pension",
    group: "연금·사회보험",
    title: "연금저축·IRP·추가 연금한도",
    kind: "세액공제",
    keys: ["pensionSaving", "irp"],
    description: "기본 합산 한도 외 DC 자기부담금·ISA 전환도 확인해요.",
    conditions: [
      "본인의 적격 납입액만 확인하고 퇴직금 이체·계좌 이전을 신규 납입으로 중복 계산하지 마세요.",
      "다른 퇴직연금 자기부담금과 ISA 만기 전환 추가 공제 대상금액이 있으면 기본 900만원 한도만으로 판단하지 마세요.",
    ],
    documents: "연금계좌 납입증명서·DC/ISA 전환 자료",
    detailTab: "accounts",
  },
  {
    id: "socialInsurance",
    group: "연금·사회보험",
    title: "국민연금·건강·요양·고용보험",
    kind: "소득공제",
    keys: ["nationalPension", "health", "longTerm", "employment"],
    description: "공적연금과 사회보험의 본인 실제 부담금을 확인해요.",
    conditions: [
      "국민연금 등 공적연금보험료와 건강·노인장기요양·고용보험은 별도의 소득공제 항목이에요. 연금저축/IRP 한도를 사용하지 않아요.",
      "회사 부담금은 제외하고 본인 납부/급여 공제액을 확인하세요. 간소화 고지액과 회사 공제액이 다르면 급여 자료와 정산 내역을 확인하세요.",
    ],
    documents: "회사 급여 공제 내역·사회보험 납부확인서",
  },
  {
    id: "salaryRelief",
    group: "가족·감면",
    title: "급여 비과세·지원금 구분",
    kind: "총급여에서 제외 · 조건별 비과세",
    keys: ["salary"],
    description: "식대·자가운전·육아·생산직 수당 등의 급여 처리를 확인해요.",
    conditions: [
      "식대·자가운전보조금·출산/보육 관련 급여·연구보조비·생산직 연장/야간수당 등은 지급 성격과 귀속연도 요건에 따라 비과세 여부가 달라요.",
      "회사 급여명세서와 영수증의 비과세 구분을 먼저 확인하세요. 총급여에 이미 제외한 금액을 소득공제로 다시 빼지 마세요. 회사 확인 없이 임의로 총급여를 낮추지 마세요.",
    ],
    documents: "급여명세서·원천징수영수증·회사 수당 지급 기준",
  },
  {
    id: "personal",
    group: "가족·감면",
    title: "본인·부양가족·추가 인적공제",
    kind: "소득공제",
    keys: [],
    description:
      "배우자·부모·자녀와 장애인·경로우대·한부모·부녀자 요건을 확인해요.",
    conditions: [
      "관계·나이·소득·생계 요건과 다른 가족의 중복 공제를 확인하세요. 장애인 등은 나이요건 예외가 있어요.",
      "간소화 자료가 조회된다고 인적공제 자격이 확정되는 것은 아니에요. 부녀자/한부모 중복 등 선택 규정도 확인하세요.",
    ],
    documents: "가족관계·소득 확인 자료·장애인증명서 등",
  },
  {
    id: "children",
    group: "가족·감면",
    title: "자녀·출산·입양",
    kind: "세액공제",
    keys: [],
    description: "자녀세액공제와 출산·입양 공제를 확인해요.",
    conditions: [
      "귀속연도의 나이·기본공제 대상·자녀 수와 공제받는 사람을 확인하세요.",
      "출산·입양의 시기와 순위를 확인하세요. 카드 한도 가산을 위한 자녀 수 선택이 자녀세액공제 신청을 대신하지는 않아요.",
    ],
    documents: "가족관계·출생·입양 관련 자료·회사 공제신고서",
  },
  {
    id: "marriage",
    group: "가족·감면",
    title: "혼인",
    kind: "세액공제",
    keys: [],
    description: "2024~2026년 혼인신고의 생애 1회 공제 여부를 확인해요.",
    conditions: [
      "해당 기간의 혼인신고 연도와 본인의 기존 공제 여부를 확인하세요. 결혼식 날짜와 혼인신고 날짜는 다를 수 있어요.",
      "배우자 기본공제와 혼인세액공제는 서로 다른 요건을 확인해야 해요.",
    ],
    documents: "혼인관계증명서·회사 신청 내역",
  },
  {
    id: "sme",
    group: "가족·감면",
    title: "중소기업 취업자 등 감면",
    kind: "소득세 감면",
    keys: ["reduction"],
    description: "청년·고령자·장애인·경력단절근로자 등의 자격을 확인해요.",
    conditions: [
      "취업 당시 요건·병역기간·감면기간·회사 규모와 업종을 확인하세요. 모든 중소기업 근로자에게 자동 적용되지는 않아요.",
      "감면 신청서 제출 여부와 회사 확인액을 확인하세요. 현재 감면 합계 입력만으로 개별 감면 자격을 판정하지 않아요.",
    ],
    documents: "취업자 소득세 감면신청서·회사 확인 자료",
  },
  {
    id: "donations",
    group: "기부·기타",
    title: "일반·고향사랑·정치·특례 기부금",
    kind: "세액공제",
    keys: ["donation", "hometown", "political", "specialDonation"],
    description: "기부 유형·귀속연도·이월·공제 순서를 확인해요.",
    conditions: [
      "기부처 자격·적격 영수증·본인/가족 귀속과 기존 공제/이월 여부를 확인하세요.",
      "고향사랑·정치자금 등은 본인 기부인지 확인하고 유형별 한도와 공제율을 따로 적용해요. 한도를 채우기 위해 기부를 늘릴 필요는 없어요.",
    ],
    documents: "기부금 영수증·명세서·이월 내역",
    detailTab: "donations",
  },
  {
    id: "standard",
    group: "기부·기타",
    title: "근로소득·표준 세액공제",
    kind: "세액공제",
    keys: [],
    description: "회사 정산에서 기본적으로 적용·비교하는 항목도 있어요.",
    conditions: [
      "근로소득공제(소득공제)와 근로소득세액공제는 다른 계산 단계예요. 영수증 공제 내역을 확인하세요.",
      "표준세액공제는 특별소득공제·특별세액공제·월세액세액공제 신청 여부 등과 연계돼요. 모든 공제에 무조건 추가할 수 없어요.",
    ],
    documents: "원천징수영수증·회사 공제신고서",
  },
  {
    id: "specialSaving",
    group: "기부·기타",
    title: "구 개인연금·우리사주·투자/저축 특례",
    kind: "소득공제 · 조건별 특례",
    keys: [],
    description: "기존 가입·출자 내역이 있는 경우 추가로 확인하세요.",
    conditions: [
      "구 개인연금저축, 소기업·소상공인 공제부금, 우리사주 출연금, 벤처투자조합 출자, 고용유지중소기업 근로자, 청년형 장기펀드 등은 각각 가입·소득·출자 시기 조건이 달라요.",
      "해당 귀속연도의 시행일과 기존 계약 경과규정을 확인하세요. 새 상품 가입이나 투자를 권하는 안내가 아니에요.",
    ],
    documents: "가입/출자/납입 증명서·해당 귀속연도 회사 확인 자료",
  },
  {
    id: "foreign",
    group: "기부·기타",
    title: "국외납부·납세조합·주택자금 경과 특례",
    kind: "세액공제·감면 · 별도 요건",
    keys: [],
    description:
      "해외 근로·납세조합·오래된 주택자금 차입 등이 있다면 확인하세요.",
    conditions: [
      "외국납부세액, 납세조합, 특정 시기 주택자금차입금 이자 공제와 조세조약·외국인 관련 감면 등은 일반적인 국내 급여와 적용 방식이 달라요.",
      "외국인 단일세율 등 선택 제도와 공제를 중복 적용하지 않는지 회사/세무 담당자에게 확인하세요.",
    ],
    documents: "외국 세금 납부증명·납세조합/차입 서류·회사 확인 자료",
  },
];
export function coverageState(
  item: CoverageItem,
  a: Amounts,
  checks: BenefitChecks,
) {
  const missing = item.keys.filter((k) => a[k].status === "unknown");
  const skipped = item.keys.filter((k) => a[k].source === "skipped");
  const reviewed = checks.reviewedBenefits?.includes(item.id) ?? false;
  return {
    missing,
    skipped,
    reviewed,
    complete: reviewed && !missing.length && !skipped.length,
    label: missing.length
      ? `미입력 ${missing.length}개`
      : skipped.length
        ? "건너뛴 금액 확인"
        : reviewed
          ? "조건 검토 기록됨"
          : "조건 검토 전",
  };
}
export function invalidateCoverage(
  checks: BenefitChecks,
  keys: FieldKey[],
): BenefitChecks {
  if (keys.includes("salary"))
    return { ...checks, reviewedBenefits: undefined };
  return {
    ...checks,
    reviewedBenefits: checks.reviewedBenefits?.filter(
      (id) =>
        !coverageItems
          .find((i) => i.id === id)
          ?.keys.some((k) => keys.includes(k)),
    ),
  };
}

export function coverageYearNotes(id: BenefitId, year: number): string[] {
  if (id === "education")
    return year === 2026
      ? [
          "2026년부터 직계비속 등의 교육비 소득요건이 폐지됐어요. 다른 공제의 소득요건까지 없어진 것은 아니에요.",
          "2026년 지출분부터 과세기간 말 9세 미만 또는 초등학교 2학년 이하의 적격 예능학원·체육시설 교육비가 추가돼요. 모든 학원비가 대상은 아니에요.",
        ]
      : [
          "2025년 교육비는 해당 연도의 대상자 소득요건을 확인하세요. 2026년 초등 저학년 예체능 학원비 확대를 2025년 사용액에 적용하지 않아요.",
        ];
  if (id === "specialSaving")
    return year === 2026
      ? [
          "청년형 장기펀드는 2025년 말까지의 적격 가입분을 확인하세요. 적용기한 종료를 기존 가입자의 공제가 모두 사라진 것으로 해석하지 마세요.",
          "국민참여형 국민성장집합투자증권저축은 2026년 5월 12일 이후 적격 투자분의 전용계좌·보유기간 등 신설 요건을 별도로 확인하세요.",
        ]
      : [
          "장기집합투자증권저축 등 기존 계약의 경과규정과 청년형 장기펀드의 2025년 말 가입기한을 확인하세요. 2026년 신설 투자 공제를 2025년에 적용하지 않아요.",
        ];
  if (id === "culture")
    return [
      year === 2025
        ? "2025년 수영장·헬스장 시설이용료는 7월 1일 이전 사용액을 구분하세요."
        : "2026년에도 적격 수영장·헬스장 시설이용료를 문화체육 사용분으로 확인하세요.",
    ];
  return [];
}
