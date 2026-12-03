import { mkdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import type { Row, Stmt } from './db';

/** Embedded Postgres for local development only (see db.ts). Data lives in ./.data/pglite. */
const g = globalThis as unknown as { __mrLocal?: PGlite };

export async function openLocal() {
  if (!g.__mrLocal) {
    const dir = process.env.MEHRORA_LOCAL_DB || '.data/pglite';
    if (!dir.startsWith('memory:')) mkdirSync('.data', { recursive: true });
    g.__mrLocal = new PGlite(dir);
  }
  const db = g.__mrLocal;
  await db.waitReady;
  return {
    query: async (text: string, params?: unknown[]): Promise<Row[]> => (await db.query(text, (params ?? []) as any[])).rows as Row[],
    tx: async (stmts: Stmt[]): Promise<Row[][]> =>
      db.transaction(async (t) => {
        const out: Row[][] = [];
        for (const s of stmts) out.push((await t.query(s.text, (s.params ?? []) as any[])).rows as Row[]);
        return out;
      }),
  };
}
