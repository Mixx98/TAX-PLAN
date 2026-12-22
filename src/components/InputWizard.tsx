import { useState } from "react";
import { ArrowLeft, ArrowRight, FileInput } from "lucide-react";
import {
  fields,
  groups,
  won,
  type Amounts,
  type FieldKey,
  type Money,
} from "../domain/model";
import { AmountInput } from "./AmountInput";

const explanations: Record<FieldKey, string> = {
  salary:
    "한 해 동안 받은 급여와 상여에서 비과세 금액을 뺀 금액이에요. 회사 원천징수영수증의 ‘총급여’를 확인하세요. 직장을 옮겼다면 이전 직장 금액도 포함해야 해요.",
  prepaidNational:
    "월급에서 미리 낸 소득세의 연간 합계예요. 원천징수영수증의 기납부세액 중 소득세를 확인하세요. 차감징수세액과는 달라요.",
  prepaidLocal:
    "월급에서 미리 낸 지방소득세의 연간 합계예요. 원천징수영수증의 기납부세액에서 지방소득세 열을 확인하세요.",
  nationalPension:
    "급여에서 본인이 부담한 국민연금의 연간 합계예요. 회사가 부담한 금액은 포함하지 않아요.",
  health:
    "본인이 부담한 건강보험료만 입력하세요. 장기요양보험료가 합쳐져 있다면 분리해서 다음 항목에 입력해야 중복되지 않아요.",
  longTerm:
    "건강보험료와 함께 납부한 장기요양보험료예요. 간소화 자료에서 별도 열로 확인할 수 있어요.",
  employment:
    "급여에서 본인이 부담한 고용보험료의 연간 합계예요. 간소화 고지금액과 회사의 실제 공제액이 다르면 회사에 확인하세요.",
  pensionSaving:
    "연금저축 계좌의 공제대상 납입액이에요. 금융기관 증명서의 순납입액과 이체·인출 내역을 확인하세요.",
  irp: "IRP에 본인이 추가로 납입한 금액이에요. 회사가 넣어준 퇴직금은 포함하지 않아요.",
  creditCard:
    "신용카드의 ‘일반’ 사용금액이에요. 전통시장·대중교통·문화비는 별도로 입력하므로 빼주세요.",
  debitCard:
    "직불·체크카드의 ‘일반’ 사용금액이에요. 전통시장·대중교통·문화비는 포함하지 않아요.",
  cash: "간소화 자료의 현금영수증 ‘일반’ 사용금액이에요. 전통시장·대중교통·문화비와 주택임차료는 별도로 확인하세요.",
  market:
    "신용카드·체크카드·현금영수증의 전통시장 사용금액을 합친 금액이에요. 일반 사용액에 중복해서 넣지 마세요.",
  transport:
    "각 결제수단의 대중교통 사용금액 합계예요. 일반 사용액에서는 제외하세요.",
  culture:
    "간소화 자료의 문화비·문화체육 사용금액 합계예요. 지출 기록과 실제 공제 자격은 별개예요.",
  rent: "한 해 납부한 월세예요. 임대차계약서와 이체 내역으로 확인하세요. 무주택 여부와 소득 등 공제 조건은 별도 확인이 필요해요.",
  housingSaving:
    "주택청약에 납입한 금액이에요. 은행 납입증명서에서 확인하세요. 납입했다고 모두 공제되는 것은 아니에요.",
  leaseLoan:
    "전세대출의 원금과 이자를 갚은 금액이에요. 금융기관 증명서의 연간 상환액을 확인하세요.",
  mortgage:
    "주택담보대출로 납부한 이자예요. 원금은 제외하며 대출 조건에 따라 공제 여부가 달라져요.",
  medical:
    "의료비와 공제대상 안경 구입비 등 연간 지출액이에요. 간소화 자료와 누락 영수증을 확인하세요.",
  reimbursement:
    "의료비에 대해 실손보험으로 돌려받은 금액이에요. 의료비와 따로 입력하세요.",
  insurance:
    "보장성보험의 연간 납입액이에요. 저축성보험은 포함하지 않아요. 피보험자의 공제 자격도 확인해야 해요.",
  education:
    "공제대상 교육비의 연간 지출액이에요. 교육비 납입증명서와 지원·환급받은 금액을 확인하세요.",
  donation:
    "일반기부금 영수증의 금액이에요. 다른 종류의 기부금과 구분해서 입력하세요.",
  hometown:
    "고향사랑기부금 영수증의 금액이에요. 일반기부금과 중복 입력하지 마세요.",
  political: "정치자금기부금 영수증의 금액이에요. 일반기부금과 구분하세요.",
  specialDonation:
    "특례 또는 이월기부금으로 확인된 금액이에요. 유형·연도별 한도가 다르므로 영수증과 기존 신고 내역을 확인하세요.",
  reduction:
    "회사에서 확인한 감면·혼인·자녀 공제 금액을 기록하는 항목이에요. 여러 공제를 구분하는 자동 자격 판정은 아직 지원하지 않아요.",
  assessedNational:
    "정산이 끝난 원천징수영수증의 ‘결정세액’ 중 소득세예요. 회사가 확정한 금액이며, 앱이 새로 예상한 세금은 아니에요. 아직 영수증이 없다면 건너뛰세요.",
  assessedLocal:
    "원천징수영수증의 ‘결정세액’ 중 지방소득세예요. 소득세 열과 구분하세요. 아직 정산 전이라면 건너뛰어도 돼요.",
};
export function InputWizard({
  amounts,
  onChange,
  onImport,
  onFinish,
}: {
  amounts: Amounts;
  onChange: (key: FieldKey, money: Money) => void;
  onImport: () => void;
  onFinish: () => void;
}) {
  const [step, setStep] = useState(() => {
    const next = fields.findIndex(([key]) => amounts[key].status === "unknown");
    return next === -1 ? fields.length : next;
  });
  const [reviewEdit, setReviewEdit] = useState(false);
  const total = fields.length + 1;
  const field = fields[step];
  const go = (n: number) => {
    setStep(n);
    window.scrollTo(0, 0);
  };
  const next = () => {
    if (reviewEdit) {
      setReviewEdit(false);
      go(fields.length);
      return;
    }
    const pending = fields.findIndex(
      ([k], i) => i > step && amounts[k].status === "unknown",
    );
    go(pending === -1 ? fields.length : pending);
  };
  return (
    <section className="wizard">
      <div className="wizard-progress">
        <span>
          {total}단계 중 {step + 1}단계 ·{" "}
          {field ? groups[field[2]] : "마지막 전체 확인"}
        </span>
        <span>
          {fields.filter(([k]) => amounts[k].status !== "unknown").length}개
          항목 확인됨
        </span>
        <progress aria-label="입력 단계" max={total} value={step + 1} />
      </div>
      {field ? (
        <div className="panel wizard-card" key={field[0]}>
          <span className="eyebrow">하나씩 차근차근</span>
          <h2>{field[1]}를 확인해 주세요</h2>
          <p>{explanations[field[0]]}</p>
          <AmountInput
            label={field[1]}
            money={amounts[field[0]]}
            onChange={(m) => onChange(field[0], m)}
          />
          <p className="muted">
            모르면 비워두고 건너뛰세요. 실제로 금액이 없는 경우에만 0원이나
            ‘해당 없음’을 선택해 주세요.
          </p>
          <div className="wizard-actions">
            <button
              className="secondary"
              disabled={step === 0}
              onClick={() => go(step - 1)}
            >
              <ArrowLeft size={16} /> 이전
            </button>
            <button className="text-button" onClick={next}>
              {amounts[field[0]].status === "unknown"
                ? "모르겠어요 · 건너뛰기"
                : "현재 값 유지하고 계속"}
            </button>
            <button
              className="primary"
              onClick={next}
              disabled={amounts[field[0]].status === "unknown"}
            >
              확인하고 다음 <ArrowRight size={16} />
            </button>
          </div>
          <div className="wizard-links">
            <button className="text-button" onClick={onImport}>
              <FileInput size={17} /> 자료 불러와 자동으로 채우기
            </button>
            <button className="text-button" onClick={() => go(fields.length)}>
              지금까지 입력한 내용 보기
            </button>
          </div>
        </div>
      ) : (
        <div className="panel">
          <h2>지금까지 입력한 내용을 확인해 주세요</h2>
          <p>
            불러온 금액도 원본과 대조해 주세요. 건너뛴 항목은 ‘확인 필요’로
            남으며 0원으로 계산하지 않아요.
          </p>
          <div className="review-list">
            {fields.map(([key, label], i) => (
              <div className="review-row" key={key}>
                <div>
                  <strong>{label}</strong>
                  <small>
                    {amounts[key].source === "import"
                      ? "자료에서 가져옴"
                      : "직접 입력"}
                  </small>
                </div>
                <span>
                  {amounts[key].status === "unknown"
                    ? "확인 필요"
                    : amounts[key].status === "notApplicable"
                      ? "해당 없음"
                      : won(amounts[key].amount)}
                </span>
                <button
                  className="text-button"
                  onClick={() => {
                    setReviewEdit(true);
                    go(i);
                  }}
                >
                  {amounts[key].status === "unknown" ? "입력" : "수정"}
                </button>
              </div>
            ))}
          </div>
          <div className="button-row">
            <button className="secondary" onClick={onImport}>
              자료 추가로 불러오기
            </button>
            <button className="primary" onClick={onFinish}>
              전체 확인했어요 · 결과 보기 <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
