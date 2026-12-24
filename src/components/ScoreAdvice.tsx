import { type BenefitScore } from "../domain/benefits";
import {
  scoreConclusion,
  type ScoreAdvice as Advice,
  type AdviceAction,
} from "../domain/scoreAdvice";
const points = (n: number) => Number(n.toFixed(1)).toLocaleString("ko-KR");
export function ScoreConclusion({
  score,
  advice,
}: {
  score: BenefitScore;
  advice: Advice[];
}) {
  const conclusion = scoreConclusion(score, advice);
  return (
    <div className="score-conclusion" aria-live="polite">
      <span>{conclusion.stage}</span>
      <h3>{conclusion.title}</h3>
      <p>{conclusion.description}</p>
      <small>
        자료·조건·누락 검토의 준비 점수예요. 환급액이나 세금 혜택의 최대
        활용률을 뜻하지 않아요.
      </small>
    </div>
  );
}
export function ScoreRecommendations({
  advice,
  onAction,
}: {
  advice: Advice[];
  onAction: (action: AdviceAction) => void;
}) {
  if (!advice.length)
    return (
      <div className="score-complete">
        <h3>현재 확인 범위의 보완 항목을 정리했어요</h3>
        <p>
          추가 지출을 할 필요는 없어요. 실제 공제 자격과 제출 서류는 회사
          담당자와 마지막으로 확인하세요.
        </p>
      </div>
    );
  const render = (items: Advice[], offset = 0) =>
    items.map((item, index) => (
      <article className="score-advice-item" key={item.id}>
        <div className="advice-heading">
          <span>{index + offset + 1}</span>
          <div>
            <small>{item.criterion}</small>
            <h4>{item.title}</h4>
          </div>
        </div>
        <p>{item.reason}</p>
        <button className="secondary" onClick={() => onAction(item.action)}>
          {item.button} →
        </button>
      </article>
    ));
  return (
    <section className="score-recommendations" aria-label="점수 보완 추천">
      <h3>이 부분부터 보완하시길 추천합니다</h3>
      <p>확인되지 않은 자료와 이미 발생한 비용의 증빙을 먼저 살펴보세요.</p>
      <div className="score-advice-list">{render(advice.slice(0, 3))}</div>
      {advice.length > 3 && (
        <details>
          <summary>다른 보완 항목 {advice.length - 3}개 보기</summary>
          <div className="score-advice-list">{render(advice.slice(3), 3)}</div>
        </details>
      )}
    </section>
  );
}
export function ScoreCriteria({ score }: { score: BenefitScore }) {
  return (
    <details className="score-criteria">
      <summary>세부 평가 기준과 점수 · {score.criteria.length}개 항목</summary>
      <p>
        자료 40점·계산 조건 40점·분야별 검토 20점의 세부 배점이에요. 확인한
        단계만 점수를 받으며 지출 금액이나 한도 소진율은 점수에 더하지 않아요.
      </p>
      <div className="score-criteria-table">
        <table>
          <caption className="sr-only">
            항목별 배점과 확인하지 않은 세부 기준
          </caption>
          <thead>
            <tr>
              <th scope="col">평가 항목</th>
              <th scope="col">획득 / 배점</th>
              <th scope="col">다음 확인</th>
            </tr>
          </thead>
          <tbody>
            {score.criteria.map((item) => {
              const done = item.checks.filter((c) => c.done).length,
                missing = item.checks.filter((c) => !c.done);
              return (
                <tr key={item.id}>
                  <th scope="row">
                    {item.label}
                    <details>
                      <summary>
                        세부 기준 {done}/{item.checks.length}
                      </summary>
                      <ul>
                        {item.checks.map((check) => (
                          <li key={check.label}>
                            <span>
                              {check.done ? "확인 완료" : "확인 필요"}
                            </span>{" "}
                            {check.label}
                          </li>
                        ))}
                      </ul>
                    </details>
                  </th>
                  <td>
                    <strong>{points(item.points)}</strong> / {points(item.max)}
                    점
                  </td>
                  <td>
                    {missing[0]?.label ?? "현재 기준 확인 완료"}
                    {missing.length > 1 && (
                      <small>외 {missing.length - 1}개</small>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="field-hint">
        2025년에는 검증된 보험 숫자 한도가 없어 해당 계산 조건을 제외하고
        카드·연금·기부 조건에 40점을 나눠 배점합니다. 점수는 앱의 자체 기준이며
        모든 공제의 적격 여부를 자동 판정하지 않아요.
      </p>
    </details>
  );
}
