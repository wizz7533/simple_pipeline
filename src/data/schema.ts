import type { Client } from "@libsql/client";

// Appliquées une seule fois, dans l'ordre. Ne jamais modifier une migration
// déjà commitée : en ajouter une à la fin.
const migrations: string[][] = [
  [
    `create table if not exists contacts (
      id integer primary key autoincrement,
      name text not null,
      company text,
      created_at text not null default current_timestamp
    )`,
  ],
  [
    "alter table contacts add column email text",
    "alter table contacts add column phone text",
  ],
  [
    "alter table contacts add column stage text not null default 'to_contact'",
    "alter table contacts add column lost integer not null default 0",
  ],
  ["alter table contacts add column follow_up text"],
  ["alter table contacts add column version integer not null default 1"],
];

const ready = new WeakMap<Client, Promise<void>>();

/** Met le schéma à jour à la première requête de chaque client, jamais au build. */
export async function ensureSchema(database: Client): Promise<void> {
  let pending = ready.get(database);
  if (!pending) {
    pending = migrate(database);
    ready.set(database, pending);
    // Après un échec, la requête suivante réessaie.
    pending.catch(() => ready.delete(database));
  }
  await pending;
}

async function migrate(database: Client): Promise<void> {
  await database.execute(
    "create table if not exists migrations (version integer primary key)",
  );
  const { rows } = await database.execute(
    "select coalesce(max(version), 0) as version from migrations",
  );
  const current = Number(rows[0].version);

  for (const [index, statements] of migrations.entries()) {
    const version = index + 1;
    if (version <= current) continue;
    // `batch` est une transaction : une migration passe en entier ou pas du tout.
    await database.batch(
      [
        { sql: "insert into migrations (version) values (?)", args: [version] },
        ...statements,
      ],
      "write",
    );
  }
}
