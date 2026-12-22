import { openDB } from "idb";
import { backupSchema, recordSchema, type TaxRecord } from "../domain/model";
const db = () =>
  openDB("tax-plan", 1, {
    upgrade(database) {
      database.createObjectStore("records", { keyPath: "year" });
    },
  });
export async function loadAll(): Promise<TaxRecord[]> {
  return (await (await db()).getAll("records")).map((r) =>
    recordSchema.parse(r),
  );
}
export async function save(r: TaxRecord) {
  await (await db()).put("records", recordSchema.parse(r));
}
export async function removeYear(year: number) {
  await (await db()).delete("records", year);
}
export async function removeAll() {
  await (await db()).clear("records");
}
export async function restore(records: TaxRecord[]) {
  const valid = backupSchema.parse({ format: "TAX-PLAN", version: 1, records });
  const database = await db();
  const transaction = database.transaction("records", "readwrite");
  for (const r of valid.records) await transaction.store.put(r);
  await transaction.done;
}
