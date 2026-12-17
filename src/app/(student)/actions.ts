"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { addComment, createPost, report, toggleLike, type TargetType } from "@/lib/board";
import { sendComplaint } from "@/lib/complaints";
import { needStudent } from "@/lib/guard";
import { moderateItem } from "@/lib/moderation";
import { cancelOuting, createOuting, type OutingKind } from "@/lib/outings";
import { sendToAdmin } from "@/lib/push";
import { cancelReservation, reserve, type ReserveResult } from "@/lib/reservations";
import { requestView } from "@/lib/points";
import { isRoomId } from "@/lib/rooms";
import { saveJpeg } from "@/lib/uploads";

// 서버 함수는 주소로 바로 불릴 수 있어서 모두 needStudent()로 다시 확인한다.
const str = (f: FormData, k: string) => String(f.get(k) ?? "");

async function savePhotos(f: FormData): Promise<string[] | null> {
  const files = f.getAll("photo").filter((x): x is File => x instanceof File && x.size > 0).slice(0, 5);
  if (files.length > 4) return null;
  const ids: string[] = [];
  for (const file of files) {
    const r = await saveJpeg(new Uint8Array(await file.arrayBuffer()));
    if (!r.ok) return null;
    ids.push(r.id);
  }
  return ids;
}

/* ---------- 예약 ---------- */

export async function reserveSeat(room: string, seat: string | null, slotId: string): Promise<ReserveResult> {
  const { c, deviceId } = await needStudent();
  if (!isRoomId(room)) return { ok: false, reason: "bad_seat" };
  const r = await reserve(c, { deviceId, room, seat, slotId: String(slotId), now: new Date() });
  revalidatePath("/rooms", "layout");
  return r;
}

export async function cancelSeat(id: string): Promise<boolean> {
  const { c, deviceId } = await needStudent();
  const ok = await cancelReservation(c, deviceId, String(id));
  revalidatePath("/", "layout");
  return ok;
}

/* ---------- 외출·외박 ---------- */

export async function applyOuting(f: FormData) {
  const { c, deviceId } = await needStudent();
  const r = await createOuting(c, {
    deviceId, kind: str(f, "kind") as OutingKind, reason: str(f, "reason"),
    leaveAt: str(f, "leaveAt"), returnAt: str(f, "returnAt"), now: new Date(),
  });
  redirect(r.ok ? "/out?m=sent" : `/out?m=${r.reason}`);
}

export async function withdrawOuting(f: FormData) {
  const { c, deviceId } = await needStudent();
  const ok = await cancelOuting(c, deviceId, str(f, "id"));
  redirect(ok ? "/out?m=cancelled" : "/out?m=cancel_failed");
}

/* ---------- 게시판 ---------- */

export async function writePost(f: FormData) {
  const { c, deviceId } = await needStudent();
  const photos = await savePhotos(f);
  if (!photos) redirect("/board/new?m=photo");
  const r = await createPost(c, { deviceId, body: str(f, "body"), anonymous: f.get("anonymous") === "1", photos });
  if (!r.ok) redirect(`/board/new?m=${r.reason}`);
  after(() => moderateItem(c, "post", r.id).catch(() => undefined));
  redirect("/board");
}

export async function writeComment(f: FormData) {
  const { c, deviceId } = await needStudent();
  const parentType = str(f, "parentType") === "notice" ? "notice" : "post";
  const parentId = str(f, "parentId");
  const r = await addComment(c, { deviceId, parentType, parentId, body: str(f, "body"), anonymous: f.get("anonymous") === "1" });
  if (r.ok) after(() => moderateItem(c, "comment", r.id).catch(() => undefined));
  revalidatePath(parentType === "notice" ? `/n/${parentId}` : `/board/${parentId}`);
}

export async function like(type: TargetType, id: string): Promise<{ liked: boolean; count: number } | null> {
  const { c, deviceId } = await needStudent();
  if (!["notice", "post", "comment"].includes(type)) return null;
  return toggleLike(c, deviceId, type, String(id)).catch(() => null); // 그사이 가려진 글이면 null
}

export async function reportItem(type: "post" | "comment", id: string): Promise<void> {
  const { c, deviceId } = await needStudent();
  if (type !== "post" && type !== "comment") return;
  const r = await report(c, deviceId, type, String(id));
  if (r.hidden) await sendToAdmin(c, { title: "신고가 쌓여 글이 가려졌어요", body: "게시판 관리에서 확인해 주세요.", url: "/admin/board", tag: "mod" }).catch(() => 0);
}

/* ---------- 민원 ---------- */

export async function sendMessage(f: FormData) {
  const { c, deviceId, me } = await needStudent();
  const photos = await savePhotos(f);
  if (!photos) redirect("/me?m=photo");
  const r = await sendComplaint(c, { deviceId, body: str(f, "body"), photos });
  if (!r.ok) redirect(`/me?m=${r.reason}`);
  after(() => sendToAdmin(c, { title: `새 민원 · ${me.room}호 ${me.name}`, body: str(f, "body").slice(0, 60), url: "/admin/complaints", tag: "complaint" }).catch(() => 0));
  redirect("/me");
}

/* ---------- 상벌점 열람 요청 ---------- */

export async function requestPoints() {
  const { c, deviceId, me } = await needStudent();
  const r = await requestView(c, { deviceId, roomNo: me.room, name: me.name, now: new Date() });
  if (r.ok) after(() => sendToAdmin(c, { title: `상벌점 열람 요청 · ${me.room}호 ${me.name}`, body: "상벌점 화면에서 보여주기·거절을 골라 주세요.", url: "/admin/points", tag: "points-req" }).catch(() => 0));
  redirect(r.ok ? "/?m=requested" : "/?m=already_pending");
}
