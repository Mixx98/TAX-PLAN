import {
  type Amounts,
  type BenefitChecks,
  type FieldKey,
  value,
  won,
} from "../domain/model";
import { cardBenefit } from "../domain/benefits";
export function CultureBenefit({
  amounts,
  year,
  checks,
  onEdit,
}: {
  amounts: Amounts;
  year: number;
  checks: BenefitChecks;
  onEdit: (key: FieldKey) => void;
}) {
  const salary = value(amounts.salary),
    culture = value(amounts.culture),
    card = cardBenefit(amounts, year, checks);
  const high = salary !== null && salary > 70000000;
  return (
    <section className="culture-benefit" aria-label="문화·체육비 공제 안내">
      <div>
        <span className="step-label">문화생활에도 소득공제 혜택이 있어요</span>
        <h3>도서·공연·영화부터 수영장·헬스장까지</h3>
        <p>
          적격 도서·신문·공연·영화관람료·박물관·미술관과 수영장·체력단련장
          시설이용료를 확인해요.
        </p>
      </div>
      <div className="culture-summary">
        <div>
          <span>입력한 문화·체육 사용액</span>
          <strong>{won(culture)}</strong>
        </div>
        <div>
          <span>문화체육 특별 공제율</span>
          <strong>
            {salary === null || salary <= 0
              ? "총급여 확인 필요"
              : high
                ? "특별 공제 대상 아님"
                : "30%"}
          </strong>
        </div>
      </div>
      <p>
        {high
          ? "총급여가 7천만원을 초과해 문화체육 특별 공제율을 적용하지 않아요. 적격 사용액은 원래 결제수단에 따라 일반 카드 공제에서 확인할 수 있어요."
          : card?.ready
            ? "아래 카드 합산 공제액에 문화·체육 사용분을 이미 포함했어요. 문화비 공제를 다시 더하지 마세요."
            : "총급여 7천만원 이하에서 적격 사용분을 카드 합산으로 계산해요. 금액과 적용 조건을 확인하면 아래 한도에 반영돼요."}
      </p>
      <ul>
        <li>
          수영장·헬스장은 2025년 7월 1일 이후 적격 시설이용료부터예요.
          강습비·회원권 등 제외 비용과 공제대상 사업자 여부를 확인하세요.
        </li>
        <li>
          시설이용료와 그 외 비용이 구분되지 않으면 국세청 기준의 대상
          시설이용료 산정(전체 금액의 50%)을 확인하세요. 간소화에 이미 반영된
          적격 금액을 다시 절반으로 줄이지 마세요.
        </li>
        <li>
          총급여 25% 기준과 기본/추가 한도를 공유해요. 문화·시장·교통의 추가
          한도도 합산하며, 30%가 그대로 환급되는 것은 아니에요.
        </li>
      </ul>
      <button className="secondary" onClick={() => onEdit("culture")}>
        {culture === null ? "문화·체육 금액 입력" : "문화·체육 금액 확인·수정"}
      </button>
    </section>
  );
}
