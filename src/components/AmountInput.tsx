import { useRef, useState } from "react";
import { Check } from "lucide-react";
import { confirmed, type Money } from "../domain/model";
import { koreanWon } from "../domain/format";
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
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="amount-field">
      <label>
        <span>{label}</span>
        <div className="money-control">
          <input
            ref={input}
            inputMode="numeric"
            aria-label={label}
            aria-invalid={!!error}
            value={
              money.status === "confirmed"
                ? money.amount.toLocaleString("ko-KR")
                : ""
            }
            disabled={money.status === "notApplicable"}
            placeholder={
              money.status === "notApplicable" ? "해당 없음" : "금액 입력"
            }
            onChange={(e) => {
              const raw = e.target.value.replaceAll(",", "");
              const before = e.target.value
                .slice(0, e.target.selectionStart ?? e.target.value.length)
                .replaceAll(",", "").length;
              if (raw === "") {
                setError("");
                onChange({ status: "unknown", amount: null, source: "manual" });
                return;
              }
              if (
                !/^\d+$/.test(raw) ||
                !Number.isSafeInteger(Number(raw)) ||
                Number(raw) > 1e12
              ) {
                setError("0 이상 1조 원 이하의 정수 금액을 입력하세요.");
                return;
              }
              setError("");
              onChange(confirmed(Number(raw)));
              requestAnimationFrame(() => {
                const el = input.current;
                if (!el || document.activeElement !== el) return;
                let pos = 0,
                  count = 0;
                while (pos < el.value.length && count < before) {
                  if (/\d/.test(el.value[pos])) count++;
                  pos++;
                }
                el.setSelectionRange(pos, pos);
              });
            }}
          />
          <span>원</span>
        </div>
      </label>
      <div className="amount-reading" aria-live="polite">
        {money.status === "confirmed"
          ? koreanWon(money.amount)
          : money.status === "notApplicable"
            ? "이 항목은 해당 없음으로 표시했어요."
            : "금액을 입력하면 한글로도 보여드려요."}
      </div>
      <div className="field-meta">
        <label
          className={
            money.status === "notApplicable"
              ? "choice-control selected"
              : "choice-control"
          }
        >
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
          />
          <span>해당 없음</span>
          {money.status === "notApplicable" && (
            <Check size={18} aria-hidden="true" />
          )}
        </label>
        <span className="field-status">
          {money.status === "confirmed"
            ? money.source === "skipped"
              ? "건너뛰어 0원 입력"
              : money.amount === 0
                ? "0원 확인됨"
                : money.source === "import"
                  ? "자료에서 가져옴"
                  : "직접 입력됨"
            : money.status === "unknown"
              ? "아직 입력하지 않았어요"
              : "선택됨"}
        </span>
      </div>
      {error && (
        <p className="field-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
