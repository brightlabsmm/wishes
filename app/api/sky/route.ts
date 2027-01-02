import { neon } from "@neondatabase/serverless";

export const dynamic = "force-dynamic";

const midnight = Date.parse("2027-01-01T00:00:00+06:30");

type Row = Record<string, unknown>;
type Sky = { at: number; total: number; events: Row[]; wishes: Row[] };
type Body = { id?: unknown; color?: unknown; later?: unknown; wish?: unknown; to?: unknown; from?: unknown; report?: unknown };

let cache: Sky | undefined;
let ready: Promise<unknown> | undefined;

// Neon Postgres over HTTP. Connected lazily so the build does not need DATABASE_URL.
async function db() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  const sql = neon(url);
  // `seq` replaces SQLite's rowid as the insertion-order tie-breaker.
  ready ??= sql
    .transaction([
      sql`create table if not exists lights (seq bigserial, id text primary key, at bigint not null, color integer not null, wish text, hidden integer not null default 0)`,
      sql`create index if not exists time_idx on lights (at)`,
      // Names shown with a wish in the sky; added after launch, so older rows have none.
      sql`alter table lights add column if not exists recipient text`,
      sql`alter table lights add column if not exists sender text`,
    ])
    .catch((error: unknown) => {
      ready = undefined;
      throw error;
    });
  await ready;
  return sql;
}

export async function GET() {
  const now = Date.now();
  if (!cache || now - cache.at > 1500 || (cache.at < midnight && now >= midnight)) {
    const sql = await db();
    const results: Row[][] = await sql.transaction([
      sql`select count(*)::int as total from lights where at <= ${now}`,
      sql`select id, color, at from lights where at <= ${now} and at > ${now - 15000} order by at desc limit 80`,
      sql`select id, color, wish, recipient as "to", sender as "from" from lights where at <= ${now} and wish is not null and hidden = 0 order by at desc, seq desc limit 100`,
      // The newest wishes alone would leave older ones out for good, so a random mix goes along with them.
      sql`select id, color, wish, recipient as "to", sender as "from" from lights where at <= ${now} and wish is not null and hidden = 0 order by random() limit 100`,
    ]);
    const [count, rows, newest, mix] = results;
    cache = {
      at: now,
      total: Number(count[0]?.total ?? 0),
      // bigint columns arrive as strings.
      events: rows.map((row) => ({ ...row, at: Number(row.at) })),
      wishes: [...new Map([...newest, ...mix].map((row) => [row.id, row])).values()],
    };
  }
  return Response.json({ ...cache, now }, { headers: { "Cache-Control": "no-store" } });
}

const bad = () => new Response(null, { status: 400 });

// Optional display name: at most 36 characters, stored trimmed. null means none, undefined means invalid.
function name(value: unknown): string | null | undefined {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string" || value.length > 36) return undefined;
  return value.trim() || null;
}

// New wishes stopped when 2 January 2027 began in Myanmar. Hiding a wish (report) still works.
const closes = Date.parse("2027-01-02T00:00:00+06:30");

export async function POST(req: Request) {
  if (req.headers.get("content-type") !== "application/json" || Number(req.headers.get("content-length")) > 6000) return bad();
  const body: Body = (await req.json().catch(() => null)) ?? {};
  const { id, color, later, wish, to, from, report } = body;
  if (typeof id !== "string" || !/^[a-f0-9-]{36}$/.test(id)) return bad();
  if (report === true) {
    const sql = await db();
    await sql`update lights set hidden = 1 where id = ${id} and wish is not null`;
    cache = undefined;
    return Response.json({ ok: true });
  }
  if (Date.now() >= closes) return Response.json({ error: "closed" }, { status: 403 });
  if (typeof color !== "number" || !Number.isInteger(color) || color < 0 || color > 4 || typeof later !== "boolean") return bad();
  if (wish !== undefined && (typeof wish !== "string" || !wish.trim() || wish.length > 600)) return bad();
  const recipient = name(to);
  const sender = name(from);
  if (recipient === undefined || sender === undefined) return bad();
  const at = later ? Math.max(midnight, Date.now()) : Date.now();
  const sql = await db();
  await sql`insert into lights (id, color, at, wish, recipient, sender) values (${id}, ${color}, ${at}, ${wish?.trim() ?? null}, ${recipient}, ${sender}) on conflict (id) do nothing`;
  cache = undefined;
  return Response.json({ at });
}
