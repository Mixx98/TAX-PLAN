import {
  ScoreConclusion,
  ScoreRecommendations,
  ScoreCriteria,
} from "./ScoreAdvice";
import { scoreAdvice, type AdviceAction } from "../domain/scoreAdvice";
import { type BenefitId } from "../domain/benefitIds";
import { BenefitCoverage } from "./BenefitCoverage";
import { CultureBenefit } from "./CultureBenefit";
import { useState, useEffect, type ReactNode } from "react";
import {
  type Amounts,
  type BenefitChecks,
  type FieldKey,
  fields,
  value,
  won,
} from "../domain/model";
import {
  benefitScore,
  benefitSource,
  cardBenefit,
  cardKeys,
  donationBenefit,
  donationKeys,
  supportedYear,
} from "../domain/benefits";
import { AmountInput } from "./AmountInput";
const pct = (n: number) => `${Math.round(n * 100)}%`;
function Gauge({
  label,
  used,
  cap,
}: {
  label: string;
  used: number;
  cap: number;
}) {
  return (
    <div className="benefit-gauge">
      <div>
        <strong>{label}</strong>
        <span>{cap > 0 ? pct(Math.min(1, used / cap)) : "적용 대상 없음"}</span>
      </div>
      <progress
        aria-label={label}
        max={Math.max(1, cap)}
        value={Math.min(used, cap)}
      />
      <small>
        {won(used)} / {won(cap)}
      </small>
    </div>
  );
}
export function BenefitWorkspace({
  amounts,
  year,
  checks,
  onChecks,
  onEdit,
  accounts,
}: {
  amounts: Amounts;
  year: number;
  checks: BenefitChecks;
  onChecks: (change: Partial<BenefitChecks>) => void;
  onEdit: (key: FieldKey) => void;
  accounts: ReactNode;
}) {
  const tabKey = `tax-plan-benefit-tab:${year}`;
  const [tab, setTab] = useState(() => {
    try {
      const saved = sessionStorage.getItem(tabKey);
      return saved === "donations" || saved === "accounts" || saved === "cards"
        ? saved
        : "overview";
    } catch {
      return "overview";
    }
  });
  const [reviewRequest, setReviewRequest] = useState<{
    id: BenefitId;
    seq: number;
  } | null>(null);
  const [panelRequest, setPanelRequest] = useState<{
    tab: string;
    seq: number;
    anchor?: "pension" | "insurance";
  } | null>(null);
  useEffect(() => {
    if (panelRequest) {
      const panel = document.getElementById(
        `benefit-panel-${panelRequest.tab}`,
      );
      const label =
        panelRequest.anchor === "pension"
          ? "연금저축·IRP 한도"
          : panelRequest.anchor === "insurance"
            ? "보장성보험료 한도"
            : null;
      const target = label
        ? panel?.querySelector<HTMLElement>(`article[aria-label="${label}"]`)
        : panel;
      target?.setAttribute("tabindex", "-1");
      target?.scrollIntoView({ block: "start" });
      target?.focus({ preventScroll: true });
    }
  }, [panelRequest]);
  const setView = (view: string) => {
    setTab(view);
    try {
      sessionStorage.setItem(tabKey, view);
    } catch {
      /* Optional view preference. */
    }
  };
  if (!supportedYear(year)) return null;
  const score = benefitScore(amounts, year, checks),
    card = cardBenefit(amounts, year, checks),
    donations = donationBenefit(amounts, year, checks);
  const advice = scoreAdvice(amounts, year, checks, score);
  const followAdvice = (action: AdviceAction) => {
    if (action.type === "field") {
      onEdit(action.field);
      return;
    }
    if (action.type === "coverage") {
      setView("overview");
      setReviewRequest((previous) => ({
        id: action.id,
        seq: (previous?.seq ?? 0) + 1,
      }));
      return;
    }
    setView(action.tab);
    setPanelRequest((previous) => ({
      tab: action.tab,
      anchor: action.anchor,
      seq: (previous?.seq ?? 0) + 1,
    }));
  };
  const culture = value(amounts.culture) ?? 0,
    high = (value(amounts.salary) ?? 0) > 70000000;
  const specialPresent =
    (value(amounts.market) ?? 0) +
      (value(amounts.transport) ?? 0) +
      (high ? 0 : culture) >
    0;
  const circumference = 2 * Math.PI * 64;
  const firstSkip = score.skippedKeys[0];
  return (
    <>
      <section className="panel benefit-score">
        <div className="section-heading">
          <span className="step-label">자료 확인 + 혜택 적용 조건 확인</span>
          <h2>
            내 연말정산 혜택 확인 점수 <small>참고 평가</small>
          </h2>
          <p>
            금액·계산 조건·누락 항목 검토 현황을 종합한 점수예요. 공식 점수나
            전체 공제의 누락 없음 인증은 아니에요.
          </p>
        </div>
        <ScoreConclusion score={score} advice={advice} />
        <div className="score-layout">
          <div
            className="score-ring"
            role="img"
            aria-label={`현재 연말정산 혜택 확인 점수 ${score.score}점, 100점 만점`}
          >
            <svg viewBox="0 0 160 160" aria-hidden="true">
              <circle cx="80" cy="80" r="64" className="score-track" />
              <circle
                cx="80"
                cy="80"
                r="64"
                className="score-arc"
                strokeDasharray={`${(circumference * score.score) / 100} ${circumference}`}
                transform="rotate(-90 80 80)"
              />
            </svg>
            <div>
              <strong>
                {score.score}
                <small>점</small>
              </strong>
              <span>현재 확인 상태 기준</span>
            </div>
          </div>
          <div className="score-breakdown">
            <div>
              <span>자료 확인</span>
              <strong>{score.dataPoints} / 40점</strong>
            </div>
            <progress
              aria-label="자료 확인 점수"
              max={40}
              value={score.dataPoints}
            />
            <div>
              <span>혜택 적용 확인</span>
              <strong>{score.benefitPoints} / 40점</strong>
            </div>
            <progress
              aria-label="혜택 적용 확인 점수"
              max={40}
              value={score.benefitPoints}
            />
            <div>
              <span>누락 혜택 검토</span>
              <strong>{score.coveragePoints} / 20점</strong>
            </div>
            <progress
              aria-label="누락 혜택 검토 점수"
              max={20}
              value={score.coveragePoints}
            />
            <p>
              대표 {score.coverageTotal}개 항목 중 금액·조건 검토 기록{" "}
              {score.coverageComplete}개
            </p>
            <p>
              {score.verified} / {fields.length}개 금액 확인 · 자격/계산 범위
              확인 전 {score.pending}개
            </p>
            <div className="score-items">
              {score.items.map((item) => (
                <span className="status-pill" key={item.label}>
                  {item.label}:{" "}
                  {item.ratio === null
                    ? "확인 필요"
                    : item.utilization === null
                      ? "해당 없음/사용액 없음 확인"
                      : `확인 완료 · 한도 ${pct(item.utilization)}`}
                </span>
              ))}
            </div>
          </div>
        </div>
        <ScoreRecommendations advice={advice} onAction={followAdvice} />
        <ScoreCriteria score={score} />
        {score.skipped > 0 && (
          <div className="score-skip-note">
            <p>
              건너뛰어 0원으로 입력한 {score.skipped}개 항목은 금액 확인 전
              점수에서 제외해요. 실제 값이 맞는지 확인한 뒤 점수가 갱신됩니다.
            </p>
            {firstSkip && (
              <button
                className="secondary compact-button"
                onClick={() => onEdit(firstSkip)}
              >
                건너뛴 금액 확인
              </button>
            )}
          </div>
        )}
        <p className="score-coverage-note">
          이 점수는 아래 전체 혜택의 자격 검토를 대신하지 않아요.
          의료·교육·주거·가족·감면도 ‘혜택 전체 보기’에서 확인하세요.
        </p>
        <details>
          <summary>점수 산정 기준과 분석 범위</summary>
          <p>
            급여·정산 자료 16점과 공제 금액 자료 24점, 카드·연금·기부·보험의
            단계별 조건 확인 40점, 6개 분야의 누락 검토 20점이에요. ‘해당
            없음’으로 확인한 지출은 새 소비 없이 정리할 수 있어요. 확인 전
            항목은 다음 확인 기준과 추천으로 안내하며 실제 한도 활용률은 별도로
            보여드려요. 지출 금액을 늘려 점수를 올리는 방식이 아니에요.
          </p>
          <p>
            부양가족·주거·의료·교육·감면의 조건 검토 기록은 반영하지만 세부
            자격과 전체 세액 한도를 자동 판정하지 않아요. 2025년 보험료의 숫자
            한도는 계산하지 않아요. 따라서 100점도 모든 연말정산 혜택을 다
            받았다는 뜻은 아니에요.
          </p>
          <p>
            점수를 올리기 위해 소비·보험 가입·기부를 늘릴 필요는 없어요. 현재
            계획한 지출과 실제 가능한 공제를 확인하는 참고값으로 사용하세요.
          </p>
        </details>
      </section>
      <section className="panel benefit-workspace">
        <div className="section-heading">
          <h2>세금 혜택 확인·한도 현황</h2>
          <p>
            문화·체육부터 의료·교육·주거·가족 공제까지 함께 확인하세요. 항목별
            적용 조건과 증빙을 보고, 계산 가능한 한도는 별도 탭에서 확인할 수
            있어요. 표시 금액은 최종 환급액이 아니에요.
          </p>
        </div>
        <div
          className="benefit-tabs"
          role="tablist"
          aria-label="혜택 한도 종류"
        >
          {[
            ["overview", "혜택 전체 보기"],
            ["cards", "카드·문화·교통"],
            ["donations", "기부금"],
            ["accounts", "연금·보험"],
          ].map(([id, label]) => (
            <button
              type="button"
              key={id}
              role="tab"
              id={`benefit-tab-${id}`}
              aria-controls={`benefit-panel-${id}`}
              aria-selected={tab === id}
              className={tab === id ? "primary" : "secondary"}
              onClick={() => setView(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <div
          tabIndex={-1}
          role="tabpanel"
          id={`benefit-panel-${tab}`}
          aria-labelledby={`benefit-tab-${tab}`}
          className="benefit-panel"
        >
          {tab === "overview" && (
            <BenefitCoverage
              key={reviewRequest?.seq ?? 0}
              initialBenefit={reviewRequest?.id}
              amounts={amounts}
              year={year}
              checks={checks}
              onChecks={onChecks}
              onEdit={onEdit}
              onDetails={setView}
            />
          )}
          {tab === "cards" && (
            <>
              <CultureBenefit
                amounts={amounts}
                year={year}
                checks={checks}
                onEdit={onEdit}
              />
              <h3>신용카드·체크카드·현금영수증 합산</h3>
              <p>
                결제수단별 공제율과 총급여 25% 기준을 적용하고, 기본 한도와 특별
                사용분의 추가 한도를 함께 계산해요. 세 결제수단의 한도를 각각
                더하지 않아요.
              </p>
              <details
                className="benefit-input-details"
                open={cardKeys.some((k) => amounts[k].status === "unknown")}
              >
                <summary>입력 금액 확인·수정</summary>
                <div className="benefit-amount-list">
                  {cardKeys.map((key) => (
                    <div key={key}>
                      <span>{fields.find(([k]) => k === key)![1]}</span>
                      <strong>{won(value(amounts[key]))}</strong>
                      <button
                        className="secondary compact-button"
                        onClick={() => onEdit(key)}
                      >
                        수정
                      </button>
                    </div>
                  ))}
                </div>
              </details>
              {year === 2026 && (
                <label className="benefit-select">
                  기본공제 대상 자녀 수
                  <select
                    aria-label="카드 기본공제 대상 자녀 수"
                    value={checks.children ?? ""}
                    onChange={(e) =>
                      onChecks({
                        children:
                          e.target.value === ""
                            ? null
                            : (Number(e.target.value) as 0 | 1 | 2),
                        cards: false,
                      })
                    }
                  >
                    <option value="">선택해 주세요</option>
                    <option value="0">없음</option>
                    <option value="1">1명</option>
                    <option value="2">2명 이상</option>
                  </select>
                  <small>
                    2026년부터 적용되는 자녀 수별 기본 한도예요. 기본공제 자격을
                    충족하는 자녀만 선택하세요.
                  </small>
                </label>
              )}
              {high && culture > 0 && (
                <AmountInput
                  label="문화비 중 신용카드 결제액"
                  money={
                    checks.cultureCredit == null
                      ? { status: "unknown", amount: null, source: "manual" }
                      : {
                          status: "confirmed",
                          amount: checks.cultureCredit,
                          source: "manual",
                        }
                  }
                  onChange={(m) =>
                    onChecks({ cultureCredit: value(m), cards: false })
                  }
                />
              )}
              <label className="choice-control limit-confirm">
                <input
                  type="checkbox"
                  checked={!!checks.cards}
                  onChange={(e) => onChecks({ cards: e.target.checked })}
                />
                <span>
                  근로기간의 공제대상 사용액이고, 세금·보험료·공제받는 기부금 등
                  제외 지출과 중복 사용액을 뺐음을 확인했어요.
                </span>
              </label>
              <label className="choice-control limit-confirm">
                <input
                  type="checkbox"
                  checked={checks.cardExtra ?? specialPresent}
                  onChange={(e) => onChecks({ cardExtra: e.target.checked })}
                />
                <span>
                  전통시장·교통·문화비의 추가 한도도 활용률 비교에 포함할게요.
                  해당 지출 계획이 없으면 평가에서 제외할 수 있어요.
                </span>
              </label>
              {card?.ready ? (
                <>
                  <div className="limit-numbers">
                    <div>
                      <span>공제대상 사용액 합계</span>
                      <strong>{won(card.total)}</strong>
                    </div>
                    <div>
                      <span>총급여 25% 기준</span>
                      <strong>{won(card.threshold)}</strong>
                    </div>
                    <div>
                      <span>카드 소득공제액</span>
                      <strong>{won(card.deduction)}</strong>
                    </div>
                  </div>
                  <Gauge
                    label="기본 소득공제 한도 활용"
                    used={card.basicUsed}
                    cap={card.basicCap}
                  />
                  <Gauge
                    label="특별 사용분 추가 한도 활용"
                    used={card.extraUsed}
                    cap={card.extraCap}
                  />
                  <p className="benefit-result-note">
                    평가에 포함한 한도 기준 활용률{" "}
                    <strong>{pct(card.utilization)}</strong> · 남은 소득공제
                    한도 <strong>{won(card.remaining)}</strong>
                  </p>
                  {card.thresholdRemaining > 0 && (
                    <p>
                      아직 총급여 25% 기준에 도달하지 않았어요. 기준까지의
                      사용액 차이는 {won(card.thresholdRemaining)}이지만 이를
                      채우려고 추가 소비할 필요는 없어요.
                    </p>
                  )}
                  <p className="field-hint">
                    추가 한도는 해당 종류의 사용액이 있을 때만 적용돼요. 표시한
                    소득공제액만큼 세금이 줄어드는 것은 아니며 소득공제
                    종합한도와 실제 공제 자격은 별도입니다.
                  </p>
                </>
              ) : (
                <div className="import-context">
                  {card?.reason}
                  {card && !card.ready && card.field && (
                    <button
                      className="secondary compact-button"
                      onClick={() => onEdit(card.field!)}
                    >
                      필요한 금액 입력
                    </button>
                  )}
                </div>
              )}
            </>
          )}
          {tab === "donations" && (
            <>
              <h3>기부 유형별 세액공제 한도</h3>
              <p>
                기부액, 공제대상 금액 한도, 법정 세액공제액(잔여세액 적용 전)을
                구분해요. ‘첫 10만원 구간 100% 활용’과 ‘연간 한도 100% 활용’은
                달라요.
              </p>
              <details
                className="benefit-input-details"
                open={donationKeys.some((k) => amounts[k].status === "unknown")}
              >
                <summary>입력 금액 확인·수정</summary>
                <div className="benefit-amount-list">
                  {donationKeys.map((key) => (
                    <div key={key}>
                      <span>{fields.find(([k]) => k === key)![1]}</span>
                      <strong>{won(value(amounts[key]))}</strong>
                      <button
                        className="secondary compact-button"
                        onClick={() => onEdit(key)}
                      >
                        수정
                      </button>
                    </div>
                  ))}
                </div>
              </details>
              <label className="benefit-select">
                일반기부금 유형
                <select
                  value={checks.donationKind ?? "unknown"}
                  onChange={(e) =>
                    onChecks({
                      donationKind: e.target
                        .value as BenefitChecks["donationKind"],
                      donations: false,
                    })
                  }
                >
                  <option value="unknown">
                    유형 확인 전 / 일반기부금 없음
                  </option>
                  <option value="nonreligious">
                    종교단체 외 일반기부금만 있음
                  </option>
                  <option value="religious">종교단체 기부금만 있음</option>
                  <option value="mixed">두 유형 혼합 / 추가 자료 필요</option>
                </select>
              </label>
              <label className="choice-control limit-confirm">
                <input
                  type="checkbox"
                  checked={!!checks.donations}
                  onChange={(e) => onChecks({ donations: e.target.checked })}
                />
                <span>
                  본인 근로소득만 있고 올해 적격 기부금이며, 특례·이월·우리사주
                  기부금과 특별재난지역 특례가 없음을 확인했어요. 고향사랑기부는
                  거주지 제한 등 자격도 확인했어요.
                </span>
              </label>
              {donations?.ready ? (
                <>
                  {donations.items.map((item) => (
                    <article className="donation-benefit" key={item.id}>
                      <h3>{item.label}</h3>
                      <div className="limit-numbers">
                        <div>
                          <span>입력한 기부액</span>
                          <strong>{won(item.current)}</strong>
                        </div>
                        <div>
                          <span>공제대상 금액 한도</span>
                          <strong>{won(item.cap)}</strong>
                        </div>
                        <div>
                          <span>법정 세액공제액 · 국세</span>
                          <strong>{won(item.credit)}</strong>
                        </div>
                      </div>
                      <Gauge
                        label={`${item.label} 연간 한도 활용`}
                        used={item.eligible}
                        cap={item.cap}
                      />
                      {item.firstTier !== null && (
                        <p>
                          첫 10만원 구간 활용률{" "}
                          <strong>{pct(item.firstTier)}</strong> · 이 구간 국세
                          공제율은 100/110이며 실제 전액 환급을 보장하지 않아요.
                        </p>
                      )}
                      <p className="field-hint">
                        현재 다른 유형 기부액을 기준으로 한 대상금액 여유:{" "}
                        {won(Math.max(0, item.cap - item.eligible))}. 다른
                        유형의 여유와 합산할 수 없어요.
                      </p>
                    </article>
                  ))}
                  <p className="field-hint">
                    정치자금→고향사랑→일반기부 순서로 소득금액 한도를 적용해요.
                    일반기부는 선택한 단일 유형의 한도이며 혼합·이월·특례는 이
                    계산에 포함되지 않아요. 실제 공제는 남은 산출세액 등으로
                    제한될 수 있고, 기부금을 늘리라는 권유가 아닙니다.
                  </p>
                </>
              ) : (
                <div className="import-context">
                  {donations?.reason}
                  {donations && !donations.ready && donations.field && (
                    <button
                      className="secondary compact-button"
                      onClick={() => onEdit(donations.field!)}
                    >
                      필요한 금액 입력
                    </button>
                  )}
                </div>
              )}
            </>
          )}
          {tab === "accounts" && accounts}
        </div>
        <a
          className="secondary compact-button source-button"
          href={benefitSource}
          target="_blank"
          rel="noreferrer"
        >
          국세청 연도별 공제 기준 확인 ↗
        </a>
      </section>
    </>
  );
}
