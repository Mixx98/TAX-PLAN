import { ArrowRight, Check, FileText, FileUp, ListChecks } from "lucide-react";
import { fields, type Amounts } from "../domain/model";
export function Dashboard({
  amounts,
  year,
  onStart,
  onImport,
}: {
  amounts: Amounts;
  year: number;
  onStart: () => void;
  onImport: () => void;
}) {
  const known = fields.filter(
    ([key]) => amounts[key].status !== "unknown",
  ).length;
  return (
    <div className="dashboard-layout">
      <section className="start-card">
        <span className="step-label">복잡한 연말정산, 차근차근</span>
        <h2>
          한 번에 하나씩,
          <br />내 연말정산을 준비하세요.
        </h2>
        <p>
          자료를 불러오거나 안내에 따라 입력해 보세요.
          <br />
          모르는 금액은 건너뛰고, 나중에 확인해도 괜찮아요.
        </p>
        <div className="button-row">
          <button className="primary" onClick={onStart}>
            연말정산 금액 확인하기 <ArrowRight size={20} />
          </button>
          <button className="secondary" onClick={onImport}>
            <FileUp size={19} /> 자료 불러오기
          </button>
        </div>
        <span className="privacy-caption">
          <Check size={17} /> 회원가입 없이, 내 기기에서만 저장해요
        </span>
      </section>
      <section className="preparation-card">
        <span className="step-label">{year}년 나의 준비 현황</span>
        <h3>{known ? "이어서 준비해 볼까요?" : "아직 입력한 자료가 없어요"}</h3>
        <div className="preparation-count">
          <strong>{known}</strong>
          <span>/ {fields.length}개 항목</span>
        </div>
        <progress
          aria-label="자료 확인 현황"
          max={fields.length}
          value={known}
        />
        <p>
          {known
            ? `확인이 필요한 ${fields.length - known}개 항목은 안내에 따라 이어서 확인하세요.`
            : "자료가 있다면 불러오기부터, 자료가 없다면 직접 입력부터 시작하세요."}
        </p>
        <span className="status-pill">
          {known ? "기기에 저장된 자료가 있어요" : "준비를 시작해 보세요"}
        </span>
      </section>
      <section className="journey-section">
        <h3>이렇게 진행해요</h3>
        <ol className="journey">
          {[
            {
              icon: FileText,
              title: "자료 입력·불러오기",
              text: "한 항목씩 입력하거나 파일에서 채워요.",
            },
            {
              icon: ListChecks,
              title: "빠진 항목 확인",
              text: "인식하지 못한 금액만 추가로 확인해요.",
            },
            {
              icon: Check,
              title: "전체 검토·결과 보기",
              text: "입력한 내용을 모아 보고 마무리해요.",
            },
          ].map((item, i) => (
            <li key={item.title}>
              <span className="journey-number">0{i + 1}</span>
              <item.icon size={22} />
              <div>
                <strong>{item.title}</strong>
                <p>{item.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
