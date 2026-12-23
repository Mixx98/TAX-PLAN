import { FileCheck2, ArrowRight } from "lucide-react";
import {
  type Amounts,
  type BenefitChecks,
  type FieldKey,
  won,
} from "../domain/model";
import {
  insuranceRoom,
  labelFor,
  pensionRoom,
  preparationItems,
} from "../domain/preparation";
import { getLimitRules } from "../rules/limits";
export function ResultsPreparation({
  amounts,
  year,
  onEdit,
  onImport,
  checks,
  onChecks,
  mode,
}: {
  amounts: Amounts;
  mode?: "preparation" | "limits";
  checks: BenefitChecks;
  onChecks: (change: Partial<BenefitChecks>) => void;
  year: number;
  onEdit: (key: FieldKey) => void;
  onImport: () => void;
}) {
  const items = preparationItems(amounts),
    rules = getLimitRules(year),
    pension = pensionRoom(amounts, year),
    insurance = insuranceRoom(amounts, year);
  const pensionScope = !!checks.pension,
    insuranceScope = !!checks.insurance;
  const showPension =
    pension &&
    !(
      amounts.pensionSaving.status === "notApplicable" &&
      amounts.irp.status === "notApplicable"
    );
  const ready = pension?.used != null && pensionScope;
  const pending = items.filter((item) => item.missing.length > 0).length;
  const renderItem = (item: (typeof items)[number]) => (
    <article className="preparation-item" key={item.title}>
      <div className="preparation-item-heading">
        <h3>{item.title}</h3>
        <span className="status-pill">{item.missing.length}개 미입력</span>
      </div>
      <p>
        <strong>준비할 자료</strong> · {item.document}
      </p>
      <p>{item.detail}</p>
      {item.missing.length > 0 && (
        <p className="missing-fields">
          미입력: {item.missing.map(labelFor).join(" · ")}
        </p>
      )}
      <div className="button-row">
        <button className="secondary" onClick={() => onEdit(item.missing[0])}>
          누락 항목 입력
          <ArrowRight size={16} />
        </button>
        <button className="secondary" onClick={onImport}>
          자료 추가하기
        </button>
      </div>
    </article>
  );
  return (
    <>
      {mode !== "limits" && items.length > 0 && (
        <section className="panel preparation-section">
          <div className="section-heading">
            <span className="step-label">
              <FileCheck2 size={17} /> 다음으로 할 일
            </span>
            <h2>추가로 준비할 자료</h2>
            <p>
              {pending}개 묶음에 미입력 항목이 있어요. 해당하는 자료만 입력해
              주세요.
            </p>
          </div>
          {items.length ? (
            <>
              <div className="preparation-grid">
                {items.slice(0, 3).map(renderItem)}
              </div>
              {items.length > 3 && (
                <details>
                  <summary>다른 준비 항목 {items.length - 3}개 더 보기</summary>
                  {items.slice(3).map(renderItem)}
                </details>
              )}
            </>
          ) : (
            <p>
              모든 항목을 해당 없음으로 정리했어요. 누락된 자료가 생기면 입력
              내용을 수정하세요.
            </p>
          )}
        </section>
      )}
      {mode !== "preparation" &&
        rules &&
        (showPension ||
          (insurance && amounts.insurance.status !== "notApplicable")) && (
          <section className="panel limits-section">
            <div className="section-heading">
              <span className="step-label">
                {year}년 귀속 · 공제 대상 금액 기준
              </span>
              <h2>현재 금액과 남은 한도</h2>
              <p>
                실제 세금 감소액이나 계좌의 납입 가능 한도가 아니에요. 기존
                납입·지출을 먼저 확인하고, 한도를 채우기 위한 추가 소비는 하지
                않아도 돼요.
              </p>
            </div>
            {showPension && pension && (
              <article className="limit-card" aria-label="연금저축·IRP 한도">
                <h3>연금저축·IRP</h3>
                <p>
                  연금저축 단독 기본 한도 {won(rules.pensionSaving)} · IRP 등을
                  포함한 합산 기본 한도 {won(rules.pensionCombined)}
                </p>
                <div className="limit-current">
                  <div>
                    <span>현재 연금저축</span>
                    <strong>
                      {amounts.pensionSaving.status === "notApplicable"
                        ? "해당 없음"
                        : won(pension.saving)}
                    </strong>
                    <button
                      className="secondary compact-button"
                      onClick={() => onEdit("pensionSaving")}
                    >
                      {pension.saving === null
                        ? "연금저축 입력"
                        : "연금저축 수정"}
                    </button>
                  </div>
                  <div>
                    <span>현재 IRP</span>
                    <strong>
                      {amounts.irp.status === "notApplicable"
                        ? "해당 없음"
                        : won(pension.irp)}
                    </strong>
                    <button
                      className="secondary compact-button"
                      onClick={() => onEdit("irp")}
                    >
                      {pension.irp === null ? "IRP 입력" : "IRP 수정"}
                    </button>
                  </div>
                </div>
                {pension.used === null ? (
                  <p className="import-context">
                    두 금액을 모두 확인해야 남은 합산 한도를 계산할 수 있어요.
                    납입액이 없다고 확인한 경우에는 0원이나 ‘해당 없음’을
                    입력하세요.
                  </p>
                ) : (
                  <>
                    <label className="choice-control limit-confirm">
                      <input
                        type="checkbox"
                        checked={pensionScope}
                        onChange={(e) =>
                          onChecks({ pension: e.target.checked })
                        }
                      />
                      <span>
                        본인의 공제대상 납입액이며, 별도의 DC 등 퇴직연금
                        자기부담금과 ISA 전환 추가한도는 없음을 확인했어요.
                      </span>
                    </label>
                    {ready && (
                      <>
                        <div className="limit-numbers">
                          <div>
                            <span>합산 한도에 반영한 금액</span>
                            <strong>{won(pension.used)}</strong>
                          </div>
                          <div>
                            <span>합산 기본 한도</span>
                            <strong>{won(rules.pensionCombined)}</strong>
                          </div>
                          <div>
                            <span>남은 합산 공제 대상 금액</span>
                            <strong>{won(pension.combinedRemaining)}</strong>
                          </div>
                        </div>
                        <p>
                          합산 공제 대상 한도 활용률{" "}
                          <strong>
                            {Math.round(
                              (100 * pension.used!) / rules.pensionCombined,
                            )}
                            %
                          </strong>
                        </p>
                        <progress
                          aria-label="연금 합산 한도 확인"
                          max={rules.pensionCombined}
                          value={pension.used}
                        />
                        <div className="limit-alternatives">
                          <p>
                            연금저축으로 더 채울 수 있는 공제 대상 금액:{" "}
                            <strong>{won(pension.savingRemaining)}</strong>
                          </p>
                          <p>
                            IRP로 더 채울 수 있는 공제 대상 금액:{" "}
                            <strong>{won(pension.irpRemaining)}</strong>
                          </p>
                          <small>
                            두 금액은 같은 합산 한도를 쓰는 대안이에요. 서로
                            더하면 안 돼요. 연금저축의 단독 한도 초과액은 IRP
                            한도를 사용한 것으로 보지 않아요.
                          </small>
                        </div>
                        <p className="field-hint">
                          이 금액만큼 환급된다는 뜻이 아니에요. 실제 추가 납입은
                          금융기관의 계좌 한도·인출 제한·잔여 세액과 생활비
                          여유를 확인한 뒤 판단하세요.
                        </p>
                      </>
                    )}
                  </>
                )}
                <a
                  className="secondary compact-button source-button"
                  href={rules.pensionSource}
                  target="_blank"
                  rel="noreferrer"
                >
                  국세청 연금계좌 기준 확인 ↗
                </a>
              </article>
            )}
            {insurance && amounts.insurance.status !== "notApplicable" && (
              <article className="limit-card" aria-label="보장성보험료 한도">
                <h3>일반 보장성보험료</h3>
                <p>
                  현재 입력액 {won(insurance.current)} · 기본 공제 대상 보험료
                  한도 {won(insurance.cap)}
                </p>
                <button
                  className="secondary compact-button"
                  onClick={() => onEdit("insurance")}
                >
                  {insurance.current === null ? "보험료 입력" : "보험료 수정"}
                </button>
                {insurance.current !== null && (
                  <>
                    <label className="choice-control limit-confirm">
                      <input
                        type="checkbox"
                        checked={insuranceScope}
                        onChange={(e) =>
                          onChecks({ insurance: e.target.checked })
                        }
                      />
                      <span>
                        근로 제공 기간의 공제대상자 일반 보장성보험료이고,
                        장애인 전용 보험료는 섞이지 않았음을 확인했어요.
                      </span>
                    </label>
                    {insuranceScope && (
                      <div className="limit-numbers">
                        <div>
                          <span>현재 보험료</span>
                          <strong>{won(insurance.current)}</strong>
                        </div>
                        <div>
                          <span>공제 대상 보험료 한도</span>
                          <strong>{won(insurance.cap)}</strong>
                        </div>
                        <div>
                          <span>아직 한도에 반영하지 않은 금액</span>
                          <strong>{won(insurance.remaining)}</strong>
                        </div>
                      </div>
                    )}
                  </>
                )}
                <p className="field-hint">
                  새 보험 가입을 권하는 금액이 아니에요. 이미 낸 보험료 중 빠진
                  증빙이 있는지 먼저 확인하세요. 장애인 전용 보험은 별도
                  한도이므로 이 계산에 포함하지 않아요.
                </p>
                <a
                  className="secondary compact-button source-button"
                  href={rules.insuranceSource!}
                  target="_blank"
                  rel="noreferrer"
                >
                  국세청 {year}년 기준 확인 ↗
                </a>
              </article>
            )}
            <p className="field-hint">
              기준 확인일 {rules.checkedAt}. 별도 특례나 다른 납입금이 있다면
              일반 한도 계산에 포함되지 않으므로 금융기관·회사에 먼저 확인해
              주세요.
            </p>
          </section>
        )}
    </>
  );
}
