import { useState } from "react";
import { confirmed, type Money } from "../domain/model";
export function AmountInput({
  label,
  money,
  onChange,
}: {
  label: string;
  money: Money;
  onChange: (m: Money) => void;
}) {
  const [error, setError] = useState("");
  return (
    <div className="amount-field">
      <label>
        <span>{label}</span>
        <div className="money-control">
          <input
            inputMode="numeric"
            aria-label={label}
            aria-invalid={!!error}
            value={money.status === "confirmed" ? money.amount : ""}
            disabled={money.status === "notApplicable"}
            placeholder={
              money.status === "notApplicable" ? "해당 없음" : "미입력"
            }
            onChange={(e) => {
              const raw = e.target.value.replaceAll(",", "");
              if (raw === "") {
                setError("");
                onChange({ status: "unknown", amount: null, source: "manual" });
                return;
              }
              if (
                !/^\d+$/.test(raw) ||
                !Number.isSafeInteger(Number(raw)) ||
                Number(raw) > 1_000_000_000_000
              ) {
                setError("0 이상의 정수 금액을 입력하세요.");
                return;
              }
              setError("");
              onChange(confirmed(Number(raw)));
            }}
          />
          <span>원</span>
        </div>
      </label>
      <div className="field-meta">
        <label>
          <input
            type="checkbox"
            aria-label={`${label} 해당 없음`}
            checked={money.status === "notApplicable"}
            onChange={(e) => {
              setError("");
              onChange(
                e.target.checked
                  ? { status: "notApplicable", amount: 0, source: "manual" }
                  : { status: "unknown", amount: null, source: "manual" },
              );
            }}
          />{" "}
          해당 없음
        </label>
        <span>
          {money.status === "confirmed"
            ? money.amount === 0
              ? "0원 확인됨"
              : money.source === "import"
                ? "가져온 값"
                : "입력 확인됨"
            : money.status === "unknown"
              ? "확인 필요"
              : "제외됨"}
        </span>
      </div>
      {error && <small role="alert">{error}</small>}
    </div>
  );
}
