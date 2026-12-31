import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { openDatabase } from "@/data/client";

// Un autre processus : SQLite ne se verrouille pas contre le sien.
const HOLD_LOCK = `
  const { DatabaseSync } = require("node:sqlite");
  const database = new DatabaseSync(process.argv[1]);
  database.exec("begin exclusive");
  console.log("locked");
  setTimeout(() => database.exec("commit"), 300);
`;

test("une écriture attend que la base soit libérée au lieu d'échouer", async () => {
  const dir = mkdtempSync(join(tmpdir(), "simple-pipeline-"));
  const file = join(dir, "test.db");
  const database = openDatabase(`file:${file}`);
  try {
    await database.execute("create table essai (id integer)");
    const other = spawn(process.execPath, ["-e", HOLD_LOCK, file], {
      stdio: ["ignore", "pipe", "ignore"],
    });
    const exited = once(other, "exit");
    await once(other.stdout, "data");
    try {
      const { rowsAffected } = await database.execute(
        "insert into essai values (1)",
      );
      expect(rowsAffected).toBe(1);
    } finally {
      await exited;
    }
  } finally {
    database.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
