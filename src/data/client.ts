import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { createClient, type Client } from "@libsql/client";

const DEFAULT_URL = "file:data/pipeline.db";

// Attente si un autre programme utilise le fichier. Sans effet sur une base distante.
const BUSY_TIMEOUT_MS = 5_000;

export function openDatabase(url: string, authToken?: string): Client {
  // SQLite crée le fichier, mais pas le dossier qui le contient.
  if (url.startsWith("file:")) {
    mkdirSync(dirname(url.slice("file:".length)), { recursive: true });
  }
  return createClient({ url, authToken, timeout: BUSY_TIMEOUT_MS });
}

let database: Client | undefined;

// Ouverture à la première requête, pour que le build ne touche pas à la base.
export function getDatabase(): Client {
  database ??= openDatabase(
    process.env.DATABASE_URL || DEFAULT_URL,
    process.env.DATABASE_AUTH_TOKEN || undefined,
  );
  return database;
}
