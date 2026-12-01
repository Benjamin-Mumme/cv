import { readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";
const globalDb = globalThis as unknown as {
  __ultronPool?: pg.Pool;
  __ultronPglite?: Promise<PGlite>;
};

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (databaseUrl !== "") {
    globalDb.__ultronPool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    return (await globalDb.__ultronPool.query(text, params)).rows as T[];
  }
  globalDb.__ultronPglite ??= startLocal().catch((error: unknown) => {
    globalDb.__ultronPglite = undefined;
    throw error;
  });
  return (await (await globalDb.__ultronPglite).query<T>(text, params)).rows;
}

async function startLocal(): Promise<PGlite> {
  const db = new PGlite();
  const files = (await readdir("migrations").catch(() => [])).filter((f) => f.endsWith(".sql")).sort();
  for (const file of files) {
    await db.exec(await readFile(`migrations/${file}`, "utf8"));
  }
  return db;
}
