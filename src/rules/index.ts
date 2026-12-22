import { rules2025 } from "./2025";
import { rules2026 } from "./2026";
export function getRules(year: number) {
  return year === 2025 ? rules2025 : year === 2026 ? rules2026 : null;
}
