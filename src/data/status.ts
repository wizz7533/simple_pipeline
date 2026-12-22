import type { Client } from "@libsql/client";
import { getDatabase } from "./client";

export async function readSqliteVersion(
  database: Client = getDatabase(),
): Promise<string> {
  const { rows } = await database.execute("select sqlite_version() as version");
  return String(rows[0].version);
}
