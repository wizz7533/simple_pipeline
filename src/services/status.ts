import { readSqliteVersion } from "@/data/status";

export async function getStatus() {
  return { sqliteVersion: await readSqliteVersion() };
}
