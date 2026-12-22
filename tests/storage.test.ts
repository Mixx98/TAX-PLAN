import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { emptyRecord, confirmed } from "../src/domain/model";
import {
  loadAll,
  save,
  restore,
  removeAll,
  removeYear,
} from "../src/storage/db";
beforeEach(async () => {
  await removeAll();
});
describe("IndexedDB 저장·복원", () => {
  it("0원·미입력을 유지하고 다시 읽는다", async () => {
    const r = emptyRecord();
    r.amounts.salary = confirmed(0);
    await save(r);
    expect(await loadAll()).toEqual([r]);
  });
  it("복원한 연도만 교체하고 나머지는 보존한다", async () => {
    await save(emptyRecord(2025));
    await save(emptyRecord(2026));
    const r = emptyRecord(2026);
    r.amounts.salary = confirmed(1234);
    await restore([r]);
    expect(
      (await loadAll()).find((x) => x.year === 2026)?.amounts.salary.amount,
    ).toBe(1234);
    expect(await loadAll()).toHaveLength(2);
  });
  it("잘못된 복원 자료는 기존 자료를 손상시키지 않는다", async () => {
    const r = emptyRecord();
    await save(r);
    await expect(restore([r, r])).rejects.toThrow();
    expect(await loadAll()).toEqual([r]);
  });
  it("연도별 삭제와 전체 삭제를 구분한다", async () => {
    await save(emptyRecord(2025));
    await save(emptyRecord(2026));
    await removeYear(2026);
    expect((await loadAll()).map((r) => r.year)).toEqual([2025]);
    await removeAll();
    expect(await loadAll()).toHaveLength(0);
  });
});
