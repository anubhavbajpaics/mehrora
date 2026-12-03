import { neon } from '@neondatabase/serverless';

/**
 * One small database layer for the whole app.
 *
 *  - On Vercel: Postgres from the Marketplace (Neon). It sets DATABASE_URL for you.
 *  - On your laptop with no DATABASE_URL: an embedded Postgres (PGlite) keeps the data in ./.data, so the admin,
 *    orders and everything else work offline with the very same SQL.
 *  - On Vercel with no database connected yet: 'none'. The site still runs from the built-in sample shop; the admin
 *    and checkout explain that a database is needed.
 */

export type Row = Record<string, any>;
export interface Stmt {
  text: string;
  params?: unknown[];
}
interface Driver {
  query(text: string, params?: unknown[]): Promise<Row[]>;
  /** statements run together, all or nothing */
  tx(stmts: Stmt[]): Promise<Row[][]>;
}
export type DbMode = 'postgres' | 'local' | 'none';

const dbUrl = () => process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.POSTGRES_URL_NON_POOLING || '';

export function dbMode(): DbMode {
  if (dbUrl()) return 'postgres';
  if (process.env.VERCEL) return 'none';
  // `next build` renders pages in several processes; an embedded database must not be opened by all of them.
  if (process.env.NEXT_PHASE === 'phase-production-build') return 'none';
  return 'local';
}

const g = globalThis as unknown as { __mrDriver?: Promise<Driver>; __mrReady?: Promise<void> };

async function makeDriver(): Promise<Driver> {
  const url = dbUrl();
  if (url) {
    const sql = neon(url);
    return {
      query: (text, params) => sql.query(text, (params ?? []) as any[]) as Promise<Row[]>,
      tx: (stmts) => sql.transaction((t) => stmts.map((s) => t.query(s.text, (s.params ?? []) as any[]))) as unknown as Promise<Row[][]>,
    };
  }
  const { openLocal } = await import('./db-local');
  return openLocal();
}

const driver = () => (g.__mrDriver ??= makeDriver().catch((e) => {
  g.__mrDriver = undefined;
  throw e;
}));

/* ───────────────────────────── schema ───────────────────────────── */

const SCHEMA: string[] = [
  `create table if not exists mr_rooms (id text primary key, pos int not null default 0, data jsonb not null)`,
  `create table if not exists mr_shelves (id text primary key, pos int not null default 0, data jsonb not null)`,
  `create table if not exists mr_products (
     id text primary key, slug text not null unique, stock int not null default 0, data jsonb not null,
     created_at timestamptz not null default now(), updated_at timestamptz not null default now())`,
  `create table if not exists mr_promos (id text primary key, pos int not null default 0, data jsonb not null)`,
  `create sequence if not exists mr_order_seq start 1001`,
  `create table if not exists mr_orders (
     id text primary key, placed_at timestamptz not null default now(), status text not null default 'new',
     phone text not null default '', email text not null default '', data jsonb not null)`,
  `create index if not exists mr_orders_phone on mr_orders (phone)`,
  `create index if not exists mr_orders_email on mr_orders (email)`,
  `create index if not exists mr_orders_placed on mr_orders (placed_at desc)`,
  `create table if not exists mr_subscribers (email text primary key, created_at timestamptz not null default now(), source text not null default 'site')`,
  `create table if not exists mr_kv (key text primary key, value jsonb not null, updated_at timestamptz not null default now())`,
  // Places an order and takes the stock in one step. If any line is short, nothing is taken and nothing is saved.
  `create or replace function mr_place_order(p_lines jsonb, p_order jsonb) returns text language plpgsql as $$
   declare l jsonb; n int; oid text;
   begin
     for l in select value from jsonb_array_elements(p_lines) loop
       update mr_products set stock = stock - (l->>'qty')::int, updated_at = now()
        where id = l->>'id' and stock >= (l->>'qty')::int;
       get diagnostics n = row_count;
       if n = 0 then raise exception 'out_of_stock:%', l->>'id'; end if;
     end loop;
     oid := 'MR-' || nextval('mr_order_seq')::text;
     insert into mr_orders (id, placed_at, status, phone, email, data)
     values (oid, now(), 'new', coalesce(p_order->>'phone', ''), lower(coalesce(p_order->>'email', '')),
       p_order || jsonb_build_object('id', oid, 'status', 'new', 'placedAt', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')));
     return oid;
   end $$`,
  // Moves an order between statuses. Cancelling puts the stock back; un-cancelling takes it out again.
  `create or replace function mr_set_order_status(p_id text, p_status text) returns jsonb language plpgsql as $$
   declare o mr_orders%rowtype; l jsonb; dir int;
   begin
     select * into o from mr_orders where id = p_id for update;
     if not found then return null; end if;
     if o.status = p_status then return o.data; end if;
     dir := case when p_status = 'cancelled' then 1 when o.status = 'cancelled' then -1 else 0 end;
     if dir <> 0 then
       for l in select value from jsonb_array_elements(o.data->'lines') loop
         update mr_products set stock = greatest(0, stock + dir * (l->>'qty')::int), updated_at = now() where id = l->>'id';
       end loop;
     end if;
     update mr_orders set status = p_status, data = jsonb_set(data, '{status}', to_jsonb(p_status)) where id = p_id;
     return (select data from mr_orders where id = p_id);
   end $$`,
];

export function ready(): Promise<void> {
  return (g.__mrReady ??= (async () => {
    const d = await driver();
    // The lock makes two processes that wake up together (a build and a visitor, two functions) take turns.
    await d.tx([{ text: 'select pg_advisory_xact_lock(727274)' }, ...SCHEMA.map((text) => ({ text }))]);
  })().catch((e) => {
    g.__mrReady = undefined;
    throw e;
  }));
}

export async function q<T = Row>(text: string, params?: unknown[]): Promise<T[]> {
  await ready();
  return (await driver()).query(text, params) as Promise<T[]>;
}

export async function tx(stmts: Stmt[]): Promise<Row[][]> {
  if (!stmts.length) return [];
  await ready();
  return (await driver()).tx(stmts);
}
