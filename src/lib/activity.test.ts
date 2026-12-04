import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, after } from "node:test";
import { activityRange } from "./activity.ts";
import { getDatabase } from "./database.server.ts";
import { readActivityReport, recordActivity } from "./activity.server.ts";

const directory = mkdtempSync(join(tmpdir(), "activity-test-"));
process.env.DATABASE_PATH = join(directory, "audit.sqlite");
after(() => {
  getDatabase().close();
  rmSync(directory, { recursive: true, force: true });
});

test("intervalos de Brasília têm fim exclusivo, semana na segunda e mês civil", () => {
  assert.deepEqual(activityRange("week", "2026-12-06"), {
    start: "2026-11-30T03:00:00.000Z",
    end: "2026-12-07T03:00:00.000Z",
    startDate: "2026-11-30",
    lastDate: "2026-12-06",
  });
  assert.equal(activityRange("month", "2024-02-29").end, "2024-03-01T03:00:00.000Z");
  assert.equal(activityRange("day", "2026-12-04").end, "2026-12-05T03:00:00.000Z");
  assert.throws(() => activityRange("day", "2026-02-30"));
  assert.throws(() => activityRange("invalid" as "day", "2026-12-04"));
});

test("resumo separa usuários, inclui inativos, pagina e respeita a meia-noite local", () => {
  const db = getDatabase();
  const add = db.prepare(
    "INSERT INTO users(name,email,partner_name,password_hash,status,role,created_at) VALUES(?,?,'','test','approved','gn',?)",
  );
  add.run("Ana", "ana@example.test", "2026-01-01");
  add.run("Bruno", "bruno@example.test", "2026-01-01");
  const event = db.prepare(
    "INSERT INTO user_activity(user_id,name,email,action,page,detail,created_at) VALUES(1,'Ana','ana@example.test',?,'/qsc','',?)",
  );
  event.run("login", "2026-12-04T02:59:59.999Z");
  event.run("login", "2026-12-04T03:00:00.000Z");
  event.run("page_view", "2026-12-04T12:00:00.000Z");
  event.run("filter", "2026-12-05T02:59:59.999Z");
  event.run("login", "2026-12-05T03:00:00.000Z");
  const report = readActivityReport("day", "2026-12-04", null, 1);
  assert.equal(report.total, 3);
  assert.deepEqual(
    [
      report.users[0].logins,
      report.users[0].views,
      report.users[0].actions,
      report.users[0].activeDays,
    ],
    [1, 1, 1, 1],
  );
  assert.equal(report.users[1].lastActivity, null);
  assert.equal(readActivityReport("day", "2026-12-04", 2, 1).total, 0);
  assert.equal(report.timeline[0].bucket, "00");
  for (let i = 0; i < 52; i++) event.run("page_view", "2026-12-04T12:00:00.000Z");
  const first = readActivityReport("day", "2026-12-04", 1, 1);
  const second = readActivityReport("day", "2026-12-04", 1, 2);
  assert.equal(first.events.length, 50);
  assert.equal(second.events.length, 5);
  assert.equal(new Set([...first.events, ...second.events].map((e) => e.id)).size, 55);
});

test("identidade vem do servidor e eventos repetidos de navegação são deduplicados", () => {
  const user = { id: 1, name: "Ana", email: "ana@example.test", role: "gn" };
  const before = (
    getDatabase().prepare("SELECT COUNT(*) n FROM user_activity").get() as { n: number }
  ).n;
  recordActivity(user, "page_view", "/movel", "", true);
  recordActivity(user, "page_view", "/movel", "", true);
  recordActivity({ ...user, id: null, role: "admin" }, "login");
  assert.equal(
    (getDatabase().prepare("SELECT COUNT(*) n FROM user_activity").get() as { n: number }).n,
    before + 1,
  );
});
