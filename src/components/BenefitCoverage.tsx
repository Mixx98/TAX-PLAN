import { type BenefitId } from "../domain/benefitIds";
import { useState, useEffect } from "react";
import {
  coverageGroups,
  coverageItems,
  coverageState,
  coverageYearNotes,
} from "../domain/coverage";
import {
  fields,
  type Amounts,
  type BenefitChecks,
  type FieldKey,
  won,
  value,
} from "../domain/model";
export function BenefitCoverage({
  amounts,
  year,
  checks,
  onChecks,
  onEdit,
  onDetails,
  initialBenefit,
}: {
  initialBenefit?: BenefitId;
  amounts: Amounts;
  year: number;
  checks: BenefitChecks;
  onChecks: (change: Partial<BenefitChecks>) => void;
  onEdit: (key: FieldKey) => void;
  onDetails: (tab: string) => void;
}) {
  const [group, setGroup] = useState<(typeof coverageGroups)[number]>(
    () =>
      coverageItems.find((item) => item.id === initialBenefit)?.group ??
      "소비·문화",
  );
  useEffect(() => {
    if (initialBenefit) {
      const element = document.getElementById(`coverage-${initialBenefit}`);
      element?.scrollIntoView({ block: "start" });
      element?.querySelector("summary")?.focus({ preventScroll: true });
    }
  }, [initialBenefit]);
  const completed = coverageItems.filter(
    (i) => coverageState(i, amounts, checks).complete,
  ).length;
  return (
    <div className="benefit-coverage">
      <div className="coverage-intro">
        <h3>놓치기 쉬운 혜택부터 확인해요</h3>
        <p>
          문화·체육, 의료·교육, 주거와 가족 공제 등 대표 {coverageItems.length}
          개 항목을 분야별로 볼 수 있어요. 금액 자료에 없는 혜택도 있으니 조건과
          증빙을 함께 확인하세요.
        </p>
        <p className="coverage-count">
          금액·조건 검토 기록 {completed} / {coverageItems.length}개{" "}
          <span>· 공제 자격 확정이나 혜택 100% 활용을 뜻하지 않아요.</span>
        </p>
      </div>
      <div
        className="coverage-filters"
        role="group"
        aria-label="혜택 안내 분야"
      >
        {coverageGroups.map((g) => (
          <button
            type="button"
            className={group === g ? "primary" : "secondary"}
            aria-pressed={group === g}
            key={g}
            onClick={() => setGroup(g)}
          >
            {g}
          </button>
        ))}
      </div>
      <div className="coverage-items">
        {coverageItems
          .filter((i) => i.group === group)
          .map((item) => {
            const state = coverageState(item, amounts, checks);
            const notes = coverageYearNotes(item.id, year);
            return (
              <details
                className="coverage-item"
                id={`coverage-${item.id}`}
                open={item.id === initialBenefit}
                key={item.id}
              >
                <summary>
                  <span>
                    <small>{item.kind}</small>
                    <strong>{item.title}</strong>
                  </span>
                  <span
                    className={`coverage-status ${state.complete ? "reviewed" : ""}`}
                  >
                    {state.label}
                  </span>
                </summary>
                <div className="coverage-body">
                  <p>{item.description}</p>
                  <h4>확인할 조건</h4>
                  <ul>
                    {[...item.conditions, ...notes].map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                  <h4>준비할 자료</h4>
                  <p>{item.documents}</p>
                  {item.keys.length > 0 && (
                    <div className="coverage-amounts">
                      {item.keys.map((key) => (
                        <div key={key}>
                          <div>
                            <span>{fields.find(([k]) => k === key)![1]}</span>
                            <strong>
                              {amounts[key].source === "skipped"
                                ? "0원 · 건너뜀"
                                : won(value(amounts[key]))}
                            </strong>
                          </div>
                          <button
                            type="button"
                            className="secondary compact-button"
                            onClick={() => onEdit(key)}
                          >
                            {amounts[key].status === "unknown"
                              ? "금액 입력"
                              : "금액 수정"}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  {!item.keys.length && (
                    <p className="field-hint">
                      이 항목은 간소화 금액만으로 판단하기 어려워요. 회사
                      공제신고서의 해당 항목과 증빙을 확인하세요. 기존
                      ‘감면·혼인·자녀 공제’ 합계만으로 세부 신청을 대신하지
                      않아요.
                    </p>
                  )}
                  {item.detailTab && (
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => onDetails(item.detailTab!)}
                    >
                      관련 한도 보기 →
                    </button>
                  )}
                  <label className="choice-control coverage-confirm">
                    <input
                      type="checkbox"
                      checked={state.reviewed}
                      onChange={(e) =>
                        onChecks({
                          reviewedBenefits: e.target.checked
                            ? [
                                ...(checks.reviewedBenefits ?? []).filter(
                                  (id) => id !== item.id,
                                ),
                                item.id,
                              ]
                            : (checks.reviewedBenefits ?? []).filter(
                                (id) => id !== item.id,
                              ),
                        })
                      }
                    />
                    <span>
                      이 항목의 조건과 필요한 증빙을 검토했어요.
                      <small>
                        검토 상태를 점수에 반영하며 금액·공제 신청은 자동
                        변경하지 않아요.
                      </small>
                    </span>
                  </label>
                </div>
              </details>
            );
          })}
      </div>
      <p className="field-hint">
        간소화에 조회되거나 검토를 체크했다고 공제되는 것은 아니에요. 연도별
        자격·중복·회사 제출 여부를 확인하세요. 의료·교육·주거처럼 대상자별
        한도가 다른 항목에는 단일 ‘한도 100%’ 수치를 만들지 않아요. 여기에서도
        안내하지 못한 개별 특례가 있을 수 있어요.
      </p>
    </div>
  );
}
