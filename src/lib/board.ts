import crypto from "node:crypto";
import type { Client, Row } from "@libsql/client";
import { getIdentity } from "./identity";
import { getSetting } from "./settings";

export type Viewer = string | "admin"; // 기기 ID 또는 사감
export type TargetType = "notice" | "post" | "comment";
export type Mod = "pending" | "ok" | "suspect" | "severe" | "unchecked";
const MAX_PHOTOS = 4;
const table = (t: TargetType) => ({ notice: "notices", post: "posts", comment: "comments" })[t];

const validBody = (s: string, max: number) => s.trim().length > 0 && s.length <= max;
const parsePhotos = (v: unknown): string[] => JSON.parse(String(v ?? "[]"));

/** 학생이 반응(댓글·좋아요·신고)할 수 있는 글인가: 있고, 가려지지 않았다 */
async function visible(c: Client, type: TargetType, id: string): Promise<boolean> {
  const r = await c.execute({ sql: `SELECT ${type === "notice" ? "0" : "hidden"} AS h FROM ${table(type)} WHERE id = ?`, args: [id] });
  return r.rows.length > 0 && !Number(r.rows[0].h);
}

/* ---------- 공지 (사감 전용 쓰기) ---------- */

export type NoticeInput = { title: string; body: string; photos: string[]; pinned: boolean; now?: Date };

export async function createNotice(c: Client, i: NoticeInput): Promise<string> {
  const id = crypto.randomUUID();
  const at = (i.now ?? new Date()).toISOString();
  await c.execute({
    sql: "INSERT INTO notices (id, title, body, photos, pinned, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    args: [id, i.title.trim().slice(0, 100), i.body.slice(0, 5000), JSON.stringify(i.photos.slice(0, MAX_PHOTOS)), i.pinned ? 1 : 0, at, at],
  });
  return id;
}

export async function updateNotice(c: Client, id: string, i: NoticeInput): Promise<void> {
  await c.execute({
    sql: "UPDATE notices SET title = ?, body = ?, photos = ?, pinned = ?, updated_at = ? WHERE id = ?",
    args: [i.title.trim().slice(0, 100), i.body.slice(0, 5000), JSON.stringify(i.photos.slice(0, MAX_PHOTOS)), i.pinned ? 1 : 0, (i.now ?? new Date()).toISOString(), id],
  });
}

export const deleteNotice = (c: Client, id: string) => deleteItem(c, "notice", id);

const counts = (type: TargetType, alias: string) => `
  (SELECT COUNT(*) FROM likes l WHERE l.target_type = '${type}' AND l.target_id = ${alias}.id) AS like_count,
  (SELECT COUNT(*) FROM likes l WHERE l.target_type = '${type}' AND l.target_id = ${alias}.id AND l.device_id = ?) AS liked`;

export type NoticeView = {
  id: string; title: string; body: string; photos: string[]; pinned: boolean; createdAt: string; updatedAt: string;
  likeCount: number; commentCount: number; liked: boolean;
};

export async function listNotices(c: Client, viewer: Viewer): Promise<NoticeView[]> {
  const r = await c.execute({
    sql: `SELECT n.*, ${counts("notice", "n")},
            (SELECT COUNT(*) FROM comments m WHERE m.parent_type = 'notice' AND m.parent_id = n.id AND m.hidden = 0) AS comment_count
          FROM notices n ORDER BY n.pinned DESC, n.created_at DESC LIMIT 100`,
    args: [viewer],
  });
  return r.rows.map(toNotice);
}

const toNotice = (x: Row): NoticeView => ({
  id: String(x.id), title: String(x.title), body: String(x.body), photos: parsePhotos(x.photos), pinned: !!x.pinned,
  createdAt: String(x.created_at), updatedAt: String(x.updated_at),
  likeCount: Number(x.like_count), commentCount: Number(x.comment_count), liked: !!Number(x.liked),
});

export async function getNotice(c: Client, id: string, viewer: Viewer): Promise<NoticeView | null> {
  const r = await c.execute({
    sql: `SELECT n.*, ${counts("notice", "n")},
            (SELECT COUNT(*) FROM comments m WHERE m.parent_type = 'notice' AND m.parent_id = n.id AND m.hidden = 0) AS comment_count
          FROM notices n WHERE n.id = ?`,
    args: [viewer, id],
  });
  return r.rows.length ? toNotice(r.rows[0]) : null;
}

/* ---------- 게시판 ---------- */

export type WriteResult = { ok: true; id: string } | { ok: false; reason: "no_identity" | "invalid" };

export async function createPost(
  c: Client, i: { deviceId: string; body: string; anonymous: boolean; photos: string[]; now?: Date },
): Promise<WriteResult> {
  if (!validBody(i.body, 2000) || i.photos.length > MAX_PHOTOS) return { ok: false, reason: "invalid" };
  const who = await getIdentity(c, i.deviceId);
  if (!who) return { ok: false, reason: "no_identity" };
  const id = crypto.randomUUID();
  await c.execute({
    sql: "INSERT INTO posts (id, device_id, anonymous, room_no, name, body, photos, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    args: [id, i.deviceId, i.anonymous ? 1 : 0, who.room, who.name, i.body.trim(), JSON.stringify(i.photos), (i.now ?? new Date()).toISOString()],
  });
  return { ok: true, id };
}

export type PostView = {
  id: string; body: string; photos: string[]; author: string; selfReported: boolean; anonymous: boolean;
  likeCount: number; commentCount: number; liked: boolean; answered: boolean; createdAt: string; mine: boolean;
  // 사감 보기에만
  deviceId?: string; realName?: string; hidden?: boolean; hiddenBy?: string | null; mod?: Mod;
};

function authorOf(x: Row): { author: string; selfReported: boolean } {
  if (x.official) return { author: "사감선생님", selfReported: false };
  return x.anonymous ? { author: "익명", selfReported: false } : { author: `${x.room_no}호 ${x.name}`, selfReported: true };
}

function toPost(x: Row, viewer: Viewer): PostView {
  const v: PostView = {
    id: String(x.id), body: String(x.body), photos: parsePhotos(x.photos), ...authorOf(x), anonymous: !!x.anonymous,
    likeCount: Number(x.like_count), commentCount: Number(x.comment_count), liked: !!Number(x.liked),
    answered: x.answered_at !== null, createdAt: String(x.created_at), mine: x.device_id === viewer,
  };
  if (viewer === "admin") {
    Object.assign(v, {
      deviceId: String(x.device_id), realName: `${x.room_no}호 ${x.name}`, hidden: !!x.hidden,
      hiddenBy: x.hidden_by === null ? null : String(x.hidden_by), mod: x.mod as Mod,
    });
  }
  return v;
}

const POST_SELECT = `SELECT p.*, ${counts("post", "p")},
  (SELECT COUNT(*) FROM comments m WHERE m.parent_type = 'post' AND m.parent_id = p.id AND m.hidden = 0) AS comment_count
  FROM posts p`;

export async function listPosts(c: Client, o: { sort: "new" | "top" | "answered"; viewer: Viewer }): Promise<PostView[]> {
  const where = [o.viewer === "admin" ? "1" : "p.hidden = 0", o.sort === "answered" ? "p.answered_at IS NOT NULL" : "1"].join(" AND ");
  const order = o.sort === "top" ? "like_count DESC, p.created_at DESC" : o.sort === "answered" ? "p.answered_at DESC" : "p.created_at DESC";
  const r = await c.execute({ sql: `${POST_SELECT} WHERE ${where} ORDER BY ${order} LIMIT 100`, args: [o.viewer] });
  return r.rows.map((x) => toPost(x, o.viewer));
}

export async function getPost(c: Client, id: string, viewer: Viewer): Promise<PostView | null> {
  const r = await c.execute({ sql: `${POST_SELECT} WHERE p.id = ?${viewer === "admin" ? "" : " AND p.hidden = 0"}`, args: [viewer, id] });
  return r.rows.length ? toPost(r.rows[0], viewer) : null;
}

/* ---------- 댓글 ---------- */

export async function addComment(
  c: Client, i: { deviceId: string; parentType: "notice" | "post"; parentId: string; body: string; anonymous: boolean; now?: Date },
): Promise<WriteResult> {
  if (!validBody(i.body, 1000) || !(await visible(c, i.parentType, i.parentId))) return { ok: false, reason: "invalid" };
  const who = await getIdentity(c, i.deviceId);
  if (!who) return { ok: false, reason: "no_identity" };
  const id = crypto.randomUUID();
  await c.execute({
    sql: "INSERT INTO comments (id, parent_type, parent_id, device_id, anonymous, room_no, name, body, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
    args: [id, i.parentType, i.parentId, i.deviceId, i.anonymous ? 1 : 0, who.room, who.name, i.body.trim(), (i.now ?? new Date()).toISOString()],
  });
  return { ok: true, id };
}

export type CommentView = {
  id: string; body: string; author: string; selfReported: boolean; official: boolean; likeCount: number; liked: boolean;
  createdAt: string; mine: boolean; deviceId?: string | null; realName?: string; hidden?: boolean; mod?: Mod;
};

export async function listComments(c: Client, parentType: "notice" | "post", parentId: string, viewer: Viewer): Promise<CommentView[]> {
  const r = await c.execute({
    sql: `SELECT m.*, ${counts("comment", "m")} FROM comments m
          WHERE m.parent_type = ? AND m.parent_id = ?${viewer === "admin" ? "" : " AND m.hidden = 0"}
          ORDER BY m.official DESC, m.created_at ASC`,
    args: [viewer, parentType, parentId],
  });
  return r.rows.map((x) => {
    const v: CommentView = {
      id: String(x.id), body: String(x.body), ...authorOf(x), official: !!x.official, likeCount: Number(x.like_count),
      liked: !!Number(x.liked), createdAt: String(x.created_at), mine: x.device_id === viewer,
    };
    if (viewer === "admin") Object.assign(v, { deviceId: x.device_id, realName: x.official ? "사감" : `${x.room_no}호 ${x.name}`, hidden: !!x.hidden, mod: x.mod });
    return v;
  });
}

/* ---------- 좋아요 · 신고 ---------- */

export async function toggleLike(c: Client, deviceId: string, type: TargetType, id: string): Promise<{ liked: boolean; count: number }> {
  if (!(await visible(c, type, id))) throw new Error("없는 글");
  const del = await c.execute({ sql: "DELETE FROM likes WHERE target_type = ? AND target_id = ? AND device_id = ?", args: [type, id, deviceId] });
  if (!del.rowsAffected) await c.execute({ sql: "INSERT INTO likes (target_type, target_id, device_id) VALUES (?, ?, ?)", args: [type, id, deviceId] });
  const n = await c.execute({ sql: "SELECT COUNT(*) AS n FROM likes WHERE target_type = ? AND target_id = ?", args: [type, id] });
  return { liked: !del.rowsAffected, count: Number(n.rows[0].n) };
}

/** 서로 다른 기기의 신고가 기준 이상이면 가린다. hidden:true면 부른 쪽이 사감에게 알린다. */
export async function report(c: Client, deviceId: string, type: "post" | "comment", id: string): Promise<{ hidden: boolean }> {
  if (!(await visible(c, type, id))) return { hidden: false }; // 이미 가려졌거나 없는 글: 할 일 없음
  if (type === "comment") {
    const o = await c.execute({ sql: "SELECT official FROM comments WHERE id = ?", args: [id] });
    if (Number(o.rows[0].official)) return { hidden: false }; // 사감 공식 답변은 신고로 못 가린다
  }
  await c.execute({ sql: "INSERT OR IGNORE INTO reports (target_type, target_id, device_id) VALUES (?, ?, ?)", args: [type, id, deviceId] });
  const n = await c.execute({ sql: "SELECT COUNT(*) AS n FROM reports WHERE target_type = ? AND target_id = ?", args: [type, id] });
  if (Number(n.rows[0].n) < (await getSetting(c, "report_threshold"))) return { hidden: false };
  const u = await c.execute({ sql: `UPDATE ${table(type)} SET hidden = 1, hidden_by = 'reports' WHERE id = ? AND hidden = 0`, args: [id] });
  return { hidden: u.rowsAffected > 0 };
}

/* ---------- 사감 ---------- */

/** 공식 답변. 알릴 기기 = 글쓴이 + 좋아요 누른 기기 */
export async function answerPost(c: Client, postId: string, body: string): Promise<{ notify: string[] }> {
  const p = await c.execute({ sql: "SELECT device_id FROM posts WHERE id = ?", args: [postId] });
  if (!p.rows.length || !validBody(body, 2000)) throw new Error("답변할 수 없음");
  const now = new Date().toISOString();
  await c.batch([
    { sql: "INSERT INTO comments (id, parent_type, parent_id, device_id, anonymous, body, official, mod, created_at) VALUES (?, 'post', ?, NULL, 0, ?, 1, 'ok', ?)", args: [crypto.randomUUID(), postId, body.trim(), now] },
    { sql: "UPDATE posts SET answered_at = ? WHERE id = ?", args: [now, postId] },
  ], "write");
  const l = await c.execute({ sql: "SELECT device_id FROM likes WHERE target_type = 'post' AND target_id = ?", args: [postId] });
  return { notify: [...new Set([String(p.rows[0].device_id), ...l.rows.map((x) => String(x.device_id))])] };
}

export async function setHidden(c: Client, type: "post" | "comment", id: string, hidden: boolean): Promise<void> {
  const stmts = [{ sql: `UPDATE ${table(type)} SET hidden = ?, hidden_by = ? WHERE id = ?`, args: [hidden ? 1 : 0, hidden ? "admin" : null, id] }];
  // 되살리면 신고를 비운다. 안 그러면 신고 하나만 더 와도 바로 다시 가려진다.
  if (!hidden) stmts.push({ sql: "DELETE FROM reports WHERE target_type = ? AND target_id = ?", args: [type, id] });
  await c.batch(stmts, "write");
}

/** 사감 전용 삭제. 딸린 댓글·좋아요·신고도 지운다. 지운 글의 사진 id를 돌려준다(파일은 부른 쪽이 지움). */
export async function deleteItem(c: Client, type: TargetType, id: string): Promise<string[]> {
  const ph = type === "comment" ? null : await c.execute({ sql: `SELECT photos FROM ${table(type)} WHERE id = ?`, args: [id] });
  const photos = ph?.rows.length ? parsePhotos(ph.rows[0].photos) : [];
  const stmts = [
    { sql: "DELETE FROM likes WHERE target_type = ? AND target_id = ?", args: [type, id] },
    { sql: "DELETE FROM reports WHERE target_type = ? AND target_id = ?", args: [type, id] },
    { sql: `DELETE FROM ${table(type)} WHERE id = ?`, args: [id] },
  ];
  if (type !== "comment") {
    stmts.unshift(
      { sql: "DELETE FROM likes WHERE target_type = 'comment' AND target_id IN (SELECT id FROM comments WHERE parent_type = ? AND parent_id = ?)", args: [type, id] },
      { sql: "DELETE FROM reports WHERE target_type = 'comment' AND target_id IN (SELECT id FROM comments WHERE parent_type = ? AND parent_id = ?)", args: [type, id] },
      { sql: "DELETE FROM comments WHERE parent_type = ? AND parent_id = ?", args: [type, id] },
    );
  }
  await c.batch(stmts, "write");
  return photos;
}

export type Flagged = { type: "post" | "comment"; id: string; parentId: string | null; parentType: "notice" | "post" | null; body: string; mod: Mod; hidden: boolean; hiddenBy: string | null; createdAt: string };

/** 사감이 먼저 볼 것: AI 의심·심각, 또는 가려진 글·댓글. "검사 안 됨"은 넣지 않는다(키가 없으면 전부라서 급한 것이 묻힌다) */
export async function flagged(c: Client): Promise<Flagged[]> {
  const cond = "(mod IN ('suspect','severe') OR hidden = 1)";
  const r = await c.execute(`
    SELECT 'post' AS type, id, NULL AS parent_id, NULL AS parent_type, body, mod, hidden, hidden_by, created_at FROM posts WHERE ${cond}
    UNION ALL
    SELECT 'comment', id, parent_id, parent_type, body, mod, hidden, hidden_by, created_at FROM comments WHERE ${cond}
    ORDER BY created_at DESC LIMIT 200`);
  return r.rows.map((x) => ({
    type: x.type as "post" | "comment", id: String(x.id), parentId: x.parent_id === null ? null : String(x.parent_id),
    parentType: x.parent_type === null ? null : (String(x.parent_type) as "notice" | "post"), body: String(x.body),
    mod: x.mod as Mod, hidden: !!x.hidden, hiddenBy: x.hidden_by === null ? null : String(x.hidden_by), createdAt: String(x.created_at),
  }));
}

/** 사진 보기 권한: 사감은 전부. 학생은 공지 사진, 보이는 청원 사진, 자기 글·자기 민원 사진만 */
export async function photoAllowed(c: Client, photoId: string, viewer: Viewer): Promise<boolean> {
  if (viewer === "admin") return true;
  const q = `%"${photoId}"%`;
  const r = await c.execute({
    sql: `SELECT 1 FROM notices WHERE photos LIKE ?
          UNION ALL SELECT 1 FROM posts WHERE photos LIKE ? AND (hidden = 0 OR device_id = ?)
          UNION ALL SELECT 1 FROM complaint_msgs WHERE photos LIKE ? AND device_id = ?
          LIMIT 1`,
    args: [q, q, viewer, q, viewer],
  });
  return r.rows.length > 0;
}
