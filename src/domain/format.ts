import { won } from "./model";
const digits = ["", "일", "이", "삼", "사", "오", "육", "칠", "팔", "구"];
export function koreanWon(amount: number): string {
  if (!Number.isSafeInteger(amount) || amount < 0 || amount > 1_000_000_000_000)
    throw new Error("지원하지 않는 금액입니다.");
  if (amount === 0) return "영 원";
  const chunks: string[] = [];
  const units = ["", "만", "억", "조"];
  for (
    let group = 0;
    amount > 0;
    group++, amount = Math.floor(amount / 10_000)
  ) {
    const part = amount % 10_000;
    if (!part) continue;
    let word = "";
    for (let power = 3; power >= 0; power--) {
      const digit = Math.floor(part / 10 ** power) % 10;
      if (digit)
        word +=
          (digit === 1 && power > 0 ? "" : digits[digit]) +
          ["", "십", "백", "천"][power];
    }
    chunks.unshift(word + units[group]);
  }
  return chunks.join(" ") + " 원";
}

export function amountTone(n: number | null): string {
  return n === null || n === 0
    ? "neutral-value"
    : n > 0
      ? "positive-value"
      : "negative-value";
}
export function signedWon(n: number | null): string {
  return n === null
    ? "미입력"
    : `${n > 0 ? "+" : n < 0 ? "−" : ""}${won(Math.abs(n))}`;
}
