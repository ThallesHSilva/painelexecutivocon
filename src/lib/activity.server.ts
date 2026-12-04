import { getDatabase } from "./database.server.ts";
import {
  activityRange,
  type ActivityAction,
  type ActivityPeriod,
  type ActivityReport,
} from "./activity.ts";

type Actor = { id: number | null; email: string; name: string; role: string };
export function recordActivity(
  user: Actor,
  action: ActivityAction,
  page = "",
  detail = "",
  deduplicate = false,
) {
  if (!user.id || user.role === "admin") return;
  try {
    const db = getDatabase();
    if (
      deduplicate &&
      db
        .prepare(
          "SELECT 1 FROM user_activity WHERE user_id = ? AND action = ? AND page = ? AND detail = ? AND created_at >= ? LIMIT 1",
        )
        .get(user.id, action, page, detail, new Date(Date.now() - 2000).toISOString())
    )
      return;
    db.prepare(
      "INSERT INTO user_activity(user_id,name,email,action,page,detail,created_at) VALUES(?,?,?,?,?,?,?)",
    ).run(
      user.id,
      user.name,
      user.email,
      action,
      page,
      detail.slice(0, 250),
      new Date().toISOString(),
    );
  } catch (error) {
    console.error("Falha ao registrar atividade:", error);
  }
}

export function readActivityReport(
  period: ActivityPeriod,
  date: string,
  userId: number | null,
  page: number,
): ActivityReport {
  const range = activityRange(period, date);
  const db = getDatabase();
  const params = [range.start, range.end, ...(userId === null ? [] : [userId])];
  const where = "created_at >= ? AND created_at < ?" + (userId === null ? "" : " AND user_id = ?");
  const users = db
    .prepare(
      `SELECT u.id,u.name,u.email,u.role,u.status,
    COALESCE(a.logins,0) logins,COALESCE(a.views,0) views,COALESCE(a.actions,0) actions,
    COALESCE(a.activeDays,0) activeDays,a.lastActivity FROM users u LEFT JOIN (
      SELECT user_id,SUM(action='login') logins,SUM(action='page_view') views,
      SUM(action NOT IN ('login','logout','page_view')) actions,
      COUNT(DISTINCT date(created_at,'-3 hours')) activeDays, MAX(created_at) lastActivity
      FROM user_activity WHERE ${where} GROUP BY user_id
    ) a ON a.user_id=u.id ORDER BY (a.lastActivity IS NOT NULL) DESC,a.lastActivity DESC,u.name COLLATE NOCASE`,
    )
    .all(...params) as ActivityReport["users"];
  const bucket =
    period === "day" ? "strftime('%H',created_at,'-3 hours')" : "date(created_at,'-3 hours')";
  const timeline = db
    .prepare(
      `SELECT ${bucket} bucket,COUNT(*) events,COUNT(DISTINCT user_id) users FROM user_activity WHERE ${where} GROUP BY bucket ORDER BY bucket`,
    )
    .all(...params) as ActivityReport["timeline"];
  const total = (
    db.prepare(`SELECT COUNT(*) total FROM user_activity WHERE ${where}`).get(...params) as {
      total: number;
    }
  ).total;
  const events = db
    .prepare(
      `SELECT id,user_id userId,name,email,action,page,detail,created_at createdAt FROM user_activity WHERE ${where} ORDER BY created_at DESC,id DESC LIMIT 50 OFFSET ?`,
    )
    .all(...params, (page - 1) * 50) as ActivityReport["events"];
  const startedAt = (
    db.prepare("SELECT value FROM activity_metadata WHERE key='started_at'").get() as {
      value: string;
    }
  ).value;
  return { range, startedAt, users, timeline, events, total, page };
}
