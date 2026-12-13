/* =====================================================================
 *  経過記録の保存期間（30日で自動消去・手動削除で完全消去）のテスト
 *    node --test src/lib/retention.test.ts
 *
 *  データベースの部分は、本番と同じ SQL（supabase/schema.sql の visit_records と
 *  supabase/visit-records-retention.sql）を PGlite（Node の中で動く Postgres）に流して確かめる。
 *  データはすべて架空。
 * ===================================================================== */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { PGlite } from "@electric-sql/pglite";

import { purgeLabel, scheduledPurgeAt } from "./retention.ts";

// 改行コード（CRLF/LF）の違いで探せなくならないようにそろえる
const SCHEMA = readFileSync(new URL("../../supabase/schema.sql", import.meta.url), "utf8").replace(
  /\r\n/g,
  "\n",
);
const RETENTION_SQL = readFileSync(
  new URL("../../supabase/visit-records-retention.sql", import.meta.url),
  "utf8",
);

/** schema.sql から、start の行から end の行の手前までを取り出す */
function section(start: string, end: string) {
  const from = SCHEMA.indexOf(start);
  const to = SCHEMA.indexOf(end, from + 1);
  assert.ok(from >= 0 && to > from, `schema.sql に「${start}」〜「${end}」が見つからない`);
  return SCHEMA.slice(from, to);
}

const USER_A = "00000000-0000-0000-0000-00000000000a";
const USER_B = "00000000-0000-0000-0000-00000000000b";
const START = "2027-01-11T00:00:00+09:00";

/** Supabase と同じ形（auth.uid()、authenticated ロール、RLS）のデータベースを用意する */
async function setupDatabase() {
  const db = new PGlite();
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    grant usage on schema auth to authenticated;
    insert into auth.users (id, email) values ('${USER_A}', 'a@example.test'), ('${USER_B}', 'b@example.test');
  `);
  await db.exec(section("create table public.visit_records", "-- care-manager-ai: known_names"));
  await db.exec(
    section("alter table public.visit_records\n  add column if not exists deleted_at", "-- RLS ポリシーは"),
  );
  await db.exec(RETENTION_SQL);
  await db.exec(`
    grant usage on schema public to authenticated;
    grant select, insert, update, delete on public.visit_records to authenticated;
    grant select on public.app_settings to authenticated;
  `);
  return db;
}

/** 作成日時を指定して架空の記録を入れ、ID を返す */
async function addRecord(db: PGlite, userId: string, createdAt: string, deletedAt: string | null = null) {
  const result = await db.query<{ id: string }>(
    `insert into public.visit_records (user_id, visit_date, display_name, note, generated_text, created_at, deleted_at)
     values ($1, '2026-12-01', 'テスト', '架空のメモ', '架空の文章', $2, $3) returning id`,
    [userId, createdAt, deletedAt],
  );
  return result.rows[0].id;
}

async function remainingIds(db: PGlite) {
  const result = await db.query<{ id: string }>("select id from public.visit_records order by created_at");
  return new Set(result.rows.map((row) => row.id));
}

async function purge(db: PGlite, asOf: string) {
  const result = await db.query<{ n: number }>("select public.purge_visit_records($1) as n", [asOf]);
  return result.rows[0].n;
}

/** ログイン中の利用者として SQL を実行する（Supabase の RLS と同じ条件） */
async function asUser<T>(db: PGlite, userId: string, fn: () => Promise<T>) {
  await db.exec(`set role authenticated; select set_config('request.jwt.claim.sub', '${userId}', false);`);
  try {
    return await fn();
  } finally {
    await db.exec("reset role; select set_config('request.jwt.claim.sub', '', false);");
  }
}

test("30日を過ぎた記録だけが消え、29日以内の記録は残る（日付を操作したデータで）", async () => {
  const db = await setupDatabase();
  const now = "2027-02-01T03:00:00+09:00";
  const old31 = await addRecord(db, USER_A, "2026-12-31T12:00:00+09:00"); // 31日以上前
  const old30 = await addRecord(db, USER_A, "2027-01-02T02:00:00+09:00"); // 30日と1時間前
  const young29 = await addRecord(db, USER_A, "2027-01-03T03:00:00+09:00"); // ちょうど29日前
  const today = await addRecord(db, USER_A, "2027-02-01T01:00:00+09:00");

  assert.equal(await purge(db, now), 2);
  const left = await remainingIds(db);
  assert.ok(!left.has(old31) && !left.has(old30), "30日を過ぎた記録が残っている");
  assert.ok(left.has(young29) && left.has(today), "29日以内の記録が消えた");
});

test("消去の開始日（2027-01-11）より前は、古い記録も削除済みの記録も消さない", async () => {
  const db = await setupDatabase();
  const old = await addRecord(db, USER_A, "2026-08-07T10:00:00+09:00");
  const softDeleted = await addRecord(db, USER_B, "2026-12-01T10:00:00+09:00", "2026-12-02T10:00:00+09:00");

  assert.equal(await purge(db, "2027-01-10T03:00:00+09:00"), 0);
  const left = await remainingIds(db);
  assert.ok(left.has(old) && left.has(softDeleted));
});

test("開始日には、30日を過ぎた記録に加えて「削除済み」のまま残っていた記録も消える", async () => {
  const db = await setupDatabase();
  const old = await addRecord(db, USER_A, "2026-08-07T10:00:00+09:00");
  const softDeletedRecent = await addRecord(db, USER_B, "2027-01-05T10:00:00+09:00", "2027-01-06T10:00:00+09:00");
  const fresh = await addRecord(db, USER_B, "2027-01-05T10:00:00+09:00");

  assert.equal(await purge(db, "2027-01-11T03:00:00+09:00"), 2);
  const left = await remainingIds(db);
  assert.ok(!left.has(old) && !left.has(softDeletedRecent));
  assert.ok(left.has(fresh), "作成から30日たっていない記録が消えた");
});

test("開始日の設定がなければ何も消さない（設定値で止められる）", async () => {
  const db = await setupDatabase();
  const old = await addRecord(db, USER_A, "2026-08-07T10:00:00+09:00");
  await db.exec("delete from public.app_settings where key = 'visit_records_purge_start'");
  assert.equal(await purge(db, "2027-03-01T03:00:00+09:00"), 0);
  assert.ok((await remainingIds(db)).has(old));
});

test("開始日は設定値で変えられる", async () => {
  const db = await setupDatabase();
  const old = await addRecord(db, USER_A, "2026-08-07T10:00:00+09:00");
  await db.exec(
    "update public.app_settings set value = '2027-02-01T00:00:00+09:00' where key = 'visit_records_purge_start'",
  );
  assert.equal(await purge(db, "2027-01-11T03:00:00+09:00"), 0);
  assert.equal(await purge(db, "2027-02-01T03:00:00+09:00"), 1);
  assert.ok(!(await remainingIds(db)).has(old));
});

test("手動削除でデータベースから実際に消える（一覧から隠すだけではない）", async () => {
  const db = await setupDatabase();
  const mine = await addRecord(db, USER_A, "2027-01-20T10:00:00+09:00");

  // API（src/app/api/records/[id]/route.ts）と同じ「delete ... where id = ?」を本人として実行する
  const deleted = await asUser(db, USER_A, () =>
    db.query("delete from public.visit_records where id = $1", [mine]),
  );
  assert.equal(deleted.affectedRows, 1);
  const raw = await db.query("select 1 from public.visit_records where id = $1", [mine]);
  assert.equal(raw.rows.length, 0, "削除した記録の行がデータベースに残っている");
});

test("他のユーザーの記録は、IDを指定しても手動削除で消えない", async () => {
  const db = await setupDatabase();
  const others = await addRecord(db, USER_B, "2027-01-20T10:00:00+09:00");
  const mine = await addRecord(db, USER_A, "2027-01-20T10:00:00+09:00");

  // 一括削除（bulk-delete）と同じ「delete ... where id in (...)」に、他人のIDを混ぜる
  const deleted = await asUser(db, USER_A, () =>
    db.query("delete from public.visit_records where id = any($1::uuid[]) returning id", [[others, mine]]),
  );
  assert.deepEqual(deleted.rows.map((row) => (row as { id: string }).id), [mine]);
  assert.ok((await remainingIds(db)).has(others), "他のユーザーの記録が消えた");
});

test("自動消去は利用者に関係なく期限だけで決まり、期限内の他ユーザーの記録は残る", async () => {
  const db = await setupDatabase();
  const oldA = await addRecord(db, USER_A, "2026-12-01T10:00:00+09:00");
  const freshA = await addRecord(db, USER_A, "2027-01-25T10:00:00+09:00");
  const freshB = await addRecord(db, USER_B, "2027-01-25T10:00:00+09:00");

  assert.equal(await purge(db, "2027-02-01T03:00:00+09:00"), 1);
  const left = await remainingIds(db);
  assert.ok(!left.has(oldA) && left.has(freshA) && left.has(freshB));
});

test("ログイン中の利用者は消去の関数を呼べない（定期ジョブだけが動かす）", async () => {
  const db = await setupDatabase();
  await assert.rejects(
    asUser(db, USER_A, () => db.query("select public.purge_visit_records()")),
    /permission denied/,
  );
});

test("ログイン中の利用者は開始日の設定を読めるが、書き換えられない", async () => {
  const db = await setupDatabase();
  const value = await asUser(db, USER_A, () =>
    db.query<{ value: string }>("select value from public.app_settings where key = 'visit_records_purge_start'"),
  );
  assert.equal(value.rows[0].value, START);
  await assert.rejects(
    asUser(db, USER_A, () => db.query("update public.app_settings set value = '2099-01-01'")),
    /permission denied/,
  );
});

/* ---- 画面の「あと◯日で自動で消えます」 ---- */

test("消える予定日：作成から30日後の最初の 3:00（日本時間）。開始日より前なら開始日", () => {
  // 開始日より後に作成 → 作成から30日後
  assert.equal(
    scheduledPurgeAt("2027-01-20T10:00:00+09:00", START)?.toISOString(),
    new Date("2027-02-20T03:00:00+09:00").toISOString(),
  );
  // ずっと前に作成 → 開始日の 3:00
  assert.equal(
    scheduledPurgeAt("2026-08-07T10:00:00+09:00", START)?.toISOString(),
    new Date("2027-01-11T03:00:00+09:00").toISOString(),
  );
});

test("表示の文言", () => {
  const now = new Date("2027-02-01T12:00:00+09:00");
  assert.equal(purgeLabel("2027-01-20T10:00:00+09:00", START, now), "あと18日で自動で消えます");
  assert.equal(purgeLabel("2027-01-02T10:00:00+09:00", START, now), "まもなく自動で消えます");
  assert.equal(purgeLabel("2026-12-13T10:00:00+09:00", START, new Date("2026-12-13T12:00:00+09:00")), "あと30日で自動で消えます");
  // 開始日が読めないときは日数を出さない
  assert.equal(purgeLabel("2027-01-20T10:00:00+09:00", null, now), "");
});
