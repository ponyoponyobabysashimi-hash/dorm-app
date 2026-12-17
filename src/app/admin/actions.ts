"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { adminFailed, adminLocked, changeEntryCode } from "@/lib/access";
import { ready } from "@/lib/db";
import { answerPost, createNotice, deleteItem, setHidden, updateNotice } from "@/lib/board";
import { adminReply } from "@/lib/complaints";
import { needAdmin } from "@/lib/guard";
import { unbindIdentity } from "@/lib/identity";
import { confirmReturn, rejectOuting } from "@/lib/outings";
import { markAllPresent, setMark, type Mark } from "@/lib/rollcall";
import { decodeCsv, parseRoster, replaceRoster } from "@/lib/roster";
import { decideView, giveEntry, voidEntry } from "@/lib/points";

import { saveSub, sendTo, sendToAllStudents, sendToMany, type PushSub } from "@/lib/push";
import { rejectReservation } from "@/lib/reservations";
import { cleanSlots, getSetting, setSetting } from "@/lib/settings";
import { removeUploads, saveJpeg } from "@/lib/uploads";
import { adminLogin, adminLogout, limitKeyFromRequest } from "@/lib/session";

// 서버 함수는 주소로 바로 불릴 수 있어서 모두 needAdmin()으로 다시 확인한다.
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const quiet = (p: Promise<unknown>) => p.catch(() => 0);

export async function login(f: FormData) {
  const c = await ready();
  const { ip } = await limitKeyFromRequest();
  const now = new Date();
  if (await adminLocked(c, ip, now)) redirect("/admin/login?m=locked");
  if (!(await adminLogin(String(f.get("password") ?? "")))) {
    await adminFailed(c, ip, now);
    redirect("/admin/login?m=wrong");
  }
  redirect("/admin");
}

export async function logout() {
  await adminLogout();
  redirect("/admin/login");
}

export async function saveAdminSubscription(sub: PushSub): Promise<void> {
  const c = await needAdmin();
  if (!sub?.endpoint?.startsWith("https://") || !sub.keys?.p256dh || !sub.keys?.auth) return;
  await saveSub(c, "admin", { endpoint: sub.endpoint, keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } });
}

/* ---------- 거절 ---------- */

export async function rejectRes(f: FormData) {
  const c = await needAdmin();
  const reason = str(f, "reason").slice(0, 200);
  if (!reason) redirect("/admin"); // 거절 이유는 꼭 적는다
  const r = await rejectReservation(c, str(f, "id"), reason);
  if (r) after(() => quiet(sendTo(c, r.deviceId, { title: "특별실 예약이 거절됐어요", body: reason, url: "/rooms", tag: "reject" })));
  revalidatePath("/admin");
}

export async function rejectOut(f: FormData) {
  const c = await needAdmin();
  const reason = str(f, "reason").slice(0, 200);
  if (!reason) redirect("/admin");
  const r = await rejectOuting(c, str(f, "id"), reason);
  if (r) after(() => quiet(sendTo(c, r.deviceId, { title: "외출·외박 신청이 거절됐어요", body: reason, url: "/out", tag: "reject" })));
  revalidatePath("/admin");
}

/* ---------- 게시판 ---------- */

const kind = (f: FormData) => (str(f, "type") === "comment" ? "comment" : "post");

export async function hideItem(f: FormData) {
  const c = await needAdmin();
  await setHidden(c, kind(f), str(f, "id"), str(f, "hidden") === "1");
  revalidatePath("/admin/board");
}

export async function removeItem(f: FormData) {
  const c = await needAdmin();
  await removeUploads(await deleteItem(c, kind(f), str(f, "id")));
  revalidatePath("/admin/board");
}

export async function answer(f: FormData) {
  const c = await needAdmin();
  const id = str(f, "id");
  if (!str(f, "body") || str(f, "body").length > 2000) redirect("/admin/board");
  const { notify } = await answerPost(c, id, str(f, "body"));
  after(() => quiet(sendToMany(c, notify, { title: "청원에 사감선생님이 답했어요", body: str(f, "body").slice(0, 60), url: `/board/${id}`, tag: `answer-${id}` })));
  revalidatePath("/admin/board");
}

/* ---------- 민원 ---------- */

export async function reply(f: FormData) {
  const c = await needAdmin();
  const deviceId = str(f, "deviceId");
  const body = str(f, "body");
  if (!body || body.length > 2000) redirect(`/admin/complaints?d=${encodeURIComponent(deviceId)}`);
  await adminReply(c, deviceId, body);
  after(() => quiet(sendTo(c, deviceId, { title: "사감선생님 답장", body: body.slice(0, 60), url: "/me", tag: "reply" })));
  redirect(`/admin/complaints?d=${encodeURIComponent(deviceId)}`);
}

/* ---------- 공지 ---------- */

export async function saveNotice(f: FormData) {
  const c = await needAdmin();
  const title = str(f, "title");
  const body = str(f, "body");
  if (!title || title.length > 100 || !body || body.length > 5000) redirect("/admin/notices?m=invalid");
  const files = f.getAll("photo").filter((x): x is File => x instanceof File && x.size > 0);
  if (files.length > 4) redirect("/admin/notices?m=photo");
  const photos: string[] = [];
  for (const file of files) {
    const r = await saveJpeg(new Uint8Array(await file.arrayBuffer()));
    if (!r.ok) redirect("/admin/notices?m=photo");
    photos.push(r.id);
  }
  const input = { title, body, photos, pinned: f.get("pinned") === "1" };
  const id = str(f, "id");
  if (id) {
    // 고칠 때 새 사진을 안 고르면 원래 사진을 둔다
    const keep = String(f.get("keepPhotos") ?? "").split(",").filter(Boolean);
    await updateNotice(c, id, { ...input, photos: photos.length ? photos : keep });
  } else {
    const nid = await createNotice(c, input);
    after(() => quiet(sendToAllStudents(c, { title: "새 공지", body: title, url: `/n/${nid}`, tag: `notice-${nid}` })));
  }
  revalidatePath("/", "layout");
  redirect("/admin/notices?m=saved");
}

export async function removeNotice(f: FormData) {
  const c = await needAdmin();
  await removeUploads(await deleteItem(c, "notice", str(f, "id")));
  revalidatePath("/", "layout");
  redirect("/admin/notices?m=deleted");
}

/* ---------- 설정 ---------- */

export async function setEntryCode(f: FormData) {
  const c = await needAdmin();
  const code = str(f, "code");
  if (!/^\d{4,6}$/.test(code)) redirect("/admin/settings?m=code_invalid");
  await changeEntryCode(c, code);
  redirect("/admin/settings?m=code_saved");
}

export async function saveSlots(f: FormData) {
  const c = await needAdmin();
  const room = str(f, "room");
  if (room !== "info" && room !== "seminar" && room !== "gym") redirect("/admin/settings");
  const starts = f.getAll("start").map(String);
  const ends = f.getAll("end").map(String);
  const list = cleanSlots(starts.map((s, i) => ({ start: s.trim(), end: (ends[i] ?? "").trim() })));
  if (!list) redirect("/admin/settings?m=slots_invalid");
  const all = await getSetting(c, "slots");
  await setSetting(c, "slots", { ...all, [room]: list });
  revalidatePath("/", "layout");
  redirect("/admin/settings?m=slots_saved");
}

export async function saveNumbers(f: FormData) {
  const c = await needAdmin();
  const cap = Number(str(f, "gym_capacity"));
  const th = Number(str(f, "report_threshold"));
  if (!Number.isInteger(cap) || cap < 0 || cap > 200 || !Number.isInteger(th) || th < 1 || th > 100) redirect("/admin/settings?m=num_invalid");
  await setSetting(c, "gym_capacity", cap);
  await setSetting(c, "report_threshold", th);
  redirect("/admin/settings?m=num_saved");
}

export async function unbind(f: FormData) {
  const c = await needAdmin();
  await unbindIdentity(c, str(f, "deviceId"));
  redirect(`/admin/settings?m=unbound&q=${encodeURIComponent(str(f, "q"))}`);
}

/* ---------- 점호·복귀 확인·명단 ---------- */

// 돌아갈 주소는 /admin/ 안의 주소만 받는다
const adminBack = (f: FormData, fallback: string) => {
  const b = str(f, "back");
  return b.startsWith("/admin") && !b.startsWith("//") ? b : fallback;
};

export async function markRoll(date: string, room: string, name: string, status: Mark | null): Promise<boolean> {
  const c = await needAdmin();
  return setMark(c, String(date), String(room), String(name), status, new Date());
}

export async function markAllAction(f: FormData) {
  const c = await needAdmin();
  const back = adminBack(f, "/admin/rollcall");
  const at = str(f, "at");
  if (!/^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/.test(at)) redirect(back);
  await markAllPresent(c, at, new Date());
  redirect(back);
}

export async function confirmReturnAction(f: FormData) {
  const c = await needAdmin();
  await confirmReturn(c, str(f, "id"), new Date());
  revalidatePath("/admin", "layout");
  redirect(adminBack(f, "/admin"));
}

export async function importRoster(f: FormData) {
  const c = await needAdmin();
  const file = f.get("file");
  let text = str(f, "csv");
  if (file instanceof File && file.size > 0) {
    if (file.size > 1_000_000) redirect("/admin/settings?m=roster_big");
    text = decodeCsv(new Uint8Array(await file.arrayBuffer()));
  }
  const r = parseRoster(text);
  if (!r.ok) redirect(`/admin/settings?m=roster_bad&e=${encodeURIComponent(r.errors.join("\n"))}`);
  if (r.rows.length > 1000) redirect("/admin/settings?m=roster_big");
  await replaceRoster(c, r.rows);
  redirect(`/admin/settings?m=roster_saved&n=${r.rows.length}`);
}

/* ---------- 상벌점 ---------- */

// back은 /admin/points로 시작하는 주소만 받는다(열린 리다이렉트 방지)
const pointsBack = (f: FormData) => {
  const b = str(f, "back");
  return b.startsWith("/admin/points") ? b : "/admin/points";
};
const withMsg = (url: string, m: string) => `${url}${url.includes("?") ? "&" : "?"}m=${m}`;

export async function giveEntryAction(f: FormData) {
  const c = await needAdmin();
  const back = pointsBack(f);
  const kindName = str(f, "kind");
  const r = await giveEntry(c, {
    roomNo: str(f, "roomNo"), name: str(f, "name"), kind: kindName, amount: Number(str(f, "amount")),
    reason: str(f, "reason"), now: new Date(),
  });
  if (!r.ok) redirect(withMsg(back, r.reason));
  after(() => quiet(sendTo(c, r.deviceId, { title: "상벌점 기록이 있어요", body: "내용은 홈의 '내 상벌점' 카드에서 사감선생님께 보여달라고 요청하면 볼 수 있어요.", url: "/", tag: "points" })));
  redirect(withMsg(back, "given"));
}

export async function voidEntryAction(f: FormData) {
  const c = await needAdmin();
  await voidEntry(c, str(f, "id"));
  redirect(withMsg(pointsBack(f), "voided"));
}

export async function decideViewAction(f: FormData) {
  const c = await needAdmin();
  const show = str(f, "show") === "1";
  const r = await decideView(c, str(f, "id"), show, new Date());
  if (r) {
    after(() => quiet(sendTo(c, r.deviceId, show
      ? { title: "상벌점을 볼 수 있어요", body: "지금 열어 두었어요. 시간이 지나면 다시 닫혀요.", url: "/", tag: "points" }
      : { title: "상벌점 열람 요청이 거절됐어요", body: "자세한 내용은 사감선생님께 직접 물어봐 주세요.", url: "/", tag: "points" })));
  }
  redirect(withMsg("/admin/points", r ? (show ? "view_shown" : "view_declined") : "view_gone"));
}
