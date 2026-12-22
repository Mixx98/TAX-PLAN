import { useState } from "react";
import { AmountInput } from "./AmountInput";
import {
  fields,
  value,
  won,
  type Amounts,
  type FieldKey,
} from "../domain/model";
export function ImportReview({
  pending,
  current,
  onChange,
  onApply,
  onCancel,
  disabled,
}: {
  pending: Partial<Amounts>;
  current: Amounts;
  onChange: (amounts: Partial<Amounts>) => void;
  onApply: (amounts: Partial<Amounts>) => void;
  onCancel: () => void;
  disabled: boolean;
}) {
  const [index, setIndex] = useState(0);
  const go = (next: number) => {
    setIndex(next);
    window.scrollTo(0, 0);
  };
  const [excluded, setExcluded] = useState<string[]>([]);
  const entries = Object.entries(pending) as [FieldKey, Amounts[FieldKey]][];
  const entry = entries[index];
  const filtered = Object.fromEntries(
    entries.filter(([key]) => !excluded.includes(key)),
  );
  const label = (key: string) => fields.find(([k]) => k === key)![1];
  return (
    <section className="panel wizard import-review">
      <div className="section-heading">
        <span className="step-label">불러오기 · 금액 확인</span>
        <h2>불러온 금액을 확인해 주세요</h2>
        <p>
          {entries.length}개 항목 중 {Math.min(index + 1, entries.length)}번째
          확인 · 금액은 합산하지 않고 교체합니다.
        </p>
      </div>
      <progress
        aria-label="인식 금액 확인"
        max={entries.length}
        value={Math.min(index + 1, entries.length)}
      />
      {entry && (
        <div className="import-entry" key={entry[0]}>
          <p className="previous-value">
            기존 {label(entry[0])}:{" "}
            <strong>
              {current[entry[0]].status === "notApplicable"
                ? "해당 없음"
                : won(value(current[entry[0]]))}
            </strong>
          </p>
          <AmountInput
            label={label(entry[0])}
            money={entry[1]}
            onChange={(m) => onChange({ ...pending, [entry[0]]: m })}
          />
          <label className="choice-control">
            <input
              type="checkbox"
              checked={!excluded.includes(entry[0])}
              onChange={(e) =>
                setExcluded((prev) =>
                  e.target.checked
                    ? prev.filter((k) => k !== entry[0])
                    : [...prev, entry[0]],
                )
              }
            />{" "}
            이 금액을 반영할게요
          </label>
          <div className="panel-actions">
            <button
              className="secondary"
              disabled={index === 0}
              onClick={() => go(index - 1)}
            >
              이전
            </button>
            <button className="primary" onClick={() => go(index + 1)}>
              {index === entries.length - 1
                ? "확인한 항목 모아보기"
                : "확인하고 다음"}
            </button>
          </div>
        </div>
      )}
      {!entry && (
        <>
          <h3>{Object.keys(filtered).length}개 항목을 입력할 준비가 됐어요</h3>
          <div className="review-list import-review-list">
            {entries.map(([key, money], i) => (
              <div className="review-row" key={key}>
                <strong>{label(key)}</strong>
                <span>
                  {excluded.includes(key)
                    ? "반영 제외"
                    : money.status === "notApplicable"
                      ? "해당 없음"
                      : won(value(money))}
                </span>
                <button className="secondary" onClick={() => go(i)}>
                  수정
                </button>
              </div>
            ))}
          </div>
          <p>
            원본과 금액을 대조했나요? 반영 후 인식되지 않은 항목만 이어서 안내해
            드려요. 다른 자료도 추가로 불러올 수 있어요.
          </p>
          <button
            className="primary"
            disabled={disabled || !Object.keys(filtered).length}
            onClick={() => onApply(filtered)}
          >
            확인한 금액 반영하고 계속하기
          </button>
        </>
      )}
      <div className="import-cancel">
        <button className="secondary" onClick={onCancel}>
          불러오기 취소
        </button>
      </div>
    </section>
  );
}
