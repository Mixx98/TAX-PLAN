import { fields, type Amounts } from "./model";
export function resumeInputStep(
  amounts: Amounts,
  saved: number | null,
): number {
  const from =
    saved !== null &&
    Number.isInteger(saved) &&
    saved >= 0 &&
    saved <= fields.length
      ? saved
      : 0;
  const next = fields.findIndex(
    ([key], i) => i >= from && amounts[key].status === "unknown",
  );
  return next === -1 ? fields.length : next;
}
