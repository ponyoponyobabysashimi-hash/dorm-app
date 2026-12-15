import { expect, test } from "vitest";
import { testDb, testStudent } from "./testdb";
import { setSetting } from "./settings";
import {
  addComment, answerPost, createNotice, createPost, deleteItem, flagged, listComments, listNotices, listPosts, report, setHidden, toggleLike,
} from "./board";

const t = (m: number) => new Date(Date.UTC(2026, 11, 16, 0, m));

test("공지: 고정이 최신 일반 공지보다 위", async () => {
  const c = await testDb();
  await createNotice(c, { title: "고정", body: "b", photos: [], pinned: true, now: t(1) });
  await createNotice(c, { title: "새 공지", body: "b", photos: [], pinned: false, now: t(5) });
  await createNotice(c, { title: "옛 공지", body: "b", photos: [], pinned: false, now: t(2) });
  expect((await listNotices(c, "x")).map((n) => n.title)).toEqual(["고정", "새 공지", "옛 공지"]);
});

test("글쓰기는 이름 묶음 필요, 본문 1~2000자, 사진 4장까지", async () => {
  const c = await testDb();
  const nobody = await testStudent(c);
  const a = await testStudent(c, "224", "김민준");
  expect(await createPost(c, { deviceId: nobody, body: "hi", anonymous: true, photos: [] })).toEqual({ ok: false, reason: "no_identity" });
  expect(await createPost(c, { deviceId: a, body: " ", anonymous: true, photos: [] })).toEqual({ ok: false, reason: "invalid" });
  expect(await createPost(c, { deviceId: a, body: "x".repeat(2001), anonymous: true, photos: [] })).toEqual({ ok: false, reason: "invalid" });
  expect(await createPost(c, { deviceId: a, body: "hi", anonymous: true, photos: ["1", "2", "3", "4", "5"] })).toEqual({ ok: false, reason: "invalid" });
  expect((await createPost(c, { deviceId: a, body: "hi", anonymous: true, photos: ["1", "2", "3", "4"] })).ok).toBe(true);
});

test("같은 기기 좋아요 두 번이면 취소", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "김민준");
  const r = await createPost(c, { deviceId: a, body: "hi", anonymous: false, photos: [] });
  if (!r.ok) throw new Error();
  expect(await toggleLike(c, a, "post", r.id)).toEqual({ liked: true, count: 1 });
  expect(await toggleLike(c, a, "post", r.id)).toEqual({ liked: false, count: 0 });
});

test("좋아요순 정렬", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "김민준");
  const b = await testStudent(c, "225", "이서연");
  const p1 = await createPost(c, { deviceId: a, body: "적음", anonymous: false, photos: [], now: t(1) });
  const p2 = await createPost(c, { deviceId: a, body: "많음", anonymous: false, photos: [], now: t(2) });
  const p3 = await createPost(c, { deviceId: a, body: "최신", anonymous: false, photos: [], now: t(3) });
  if (!p1.ok || !p2.ok || !p3.ok) throw new Error();
  await toggleLike(c, a, "post", p2.id);
  await toggleLike(c, b, "post", p2.id);
  await toggleLike(c, a, "post", p1.id);
  expect((await listPosts(c, { sort: "top", viewer: a })).map((p) => p.body)).toEqual(["많음", "적음", "최신"]);
  expect((await listPosts(c, { sort: "new", viewer: a })).map((p) => p.body)).toEqual(["최신", "많음", "적음"]);
});

test("익명 글은 학생 보기에 이름·기기 없음, 사감 보기엔 기기 있음. 실명은 직접 적은 이름", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "김민준");
  await createPost(c, { deviceId: a, body: "익명", anonymous: true, photos: [], now: t(1) });
  await createPost(c, { deviceId: a, body: "실명", anonymous: false, photos: [], now: t(2) });
  const [real, anon] = await listPosts(c, { sort: "new", viewer: a });
  expect(anon).toMatchObject({ author: "익명", selfReported: false });
  expect(JSON.stringify(anon)).not.toContain("김민준");
  expect(anon.deviceId).toBeUndefined();
  expect(real).toMatchObject({ author: "224호 김민준", selfReported: true });
  const adminView = await listPosts(c, { sort: "new", viewer: "admin" });
  expect(adminView[1]).toMatchObject({ author: "익명", deviceId: a, realName: "224호 김민준" });
});

test("가린 글은 학생에게 안 보이고 사감에게는 보임", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "김민준");
  const r = await createPost(c, { deviceId: a, body: "x", anonymous: true, photos: [] });
  if (!r.ok) throw new Error();
  await setHidden(c, "post", r.id, true);
  expect(await listPosts(c, { sort: "new", viewer: a })).toEqual([]);
  expect(await listPosts(c, { sort: "new", viewer: "admin" })).toHaveLength(1);
  await setHidden(c, "post", r.id, false);
  expect(await listPosts(c, { sort: "new", viewer: a })).toHaveLength(1);
});

test("같은 기기 신고 5번은 1번, 다른 기기 5대면 가려짐", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "김민준");
  const r = await createPost(c, { deviceId: a, body: "x", anonymous: true, photos: [] });
  if (!r.ok) throw new Error();
  for (let i = 0; i < 5; i++) expect(await report(c, a, "post", r.id)).toEqual({ hidden: false });
  const others = [];
  for (let i = 0; i < 4; i++) others.push(await testStudent(c));
  const results = [];
  for (const o of others) results.push(await report(c, o, "post", r.id));
  expect(results.map((x) => x.hidden)).toEqual([false, false, false, true]);
  expect(await listPosts(c, { sort: "new", viewer: a })).toEqual([]);
  expect((await flagged(c)).map((f) => f.id)).toContain(r.id);
});

test("신고 기준은 설정값을 따름", async () => {
  const c = await testDb();
  await setSetting(c, "report_threshold", 1);
  const a = await testStudent(c, "224", "김민준");
  const r = await createPost(c, { deviceId: a, body: "x", anonymous: true, photos: [] });
  if (!r.ok) throw new Error();
  expect(await report(c, a, "post", r.id)).toEqual({ hidden: true });
});

test("사감 답변: 공식 댓글, 답변 완료 탭, 알림 대상은 글쓴이+좋아요 기기", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "김민준");
  const b = await testStudent(c, "225", "이서연");
  const r = await createPost(c, { deviceId: a, body: "에어컨", anonymous: true, photos: [] });
  await createPost(c, { deviceId: a, body: "다른 글", anonymous: true, photos: [] });
  if (!r.ok) throw new Error();
  await toggleLike(c, a, "post", r.id);
  await toggleLike(c, b, "post", r.id);
  const { notify } = await answerPost(c, r.id, "다음 주에 고칩니다");
  expect(notify.sort()).toEqual([a, b].sort());
  const answered = await listPosts(c, { sort: "answered", viewer: b });
  expect(answered.map((p) => p.body)).toEqual(["에어컨"]);
  const comments = await listComments(c, "post", r.id, b);
  expect(comments[0]).toMatchObject({ official: true, author: "사감선생님", body: "다음 주에 고칩니다" });
});

test("댓글: 익명/실명, 좋아요, 공지에도 달림, 삭제", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "김민준");
  const n = await createNotice(c, { title: "공지", body: "b", photos: [], pinned: false });
  const cm = await addComment(c, { deviceId: a, parentType: "notice", parentId: n, body: "질문", anonymous: false });
  if (!cm.ok) throw new Error();
  expect(await toggleLike(c, a, "comment", cm.id)).toEqual({ liked: true, count: 1 });
  const [only] = await listComments(c, "notice", n, a);
  expect(only).toMatchObject({ author: "224호 김민준", likeCount: 1, liked: true });
  expect((await listNotices(c, a))[0].commentCount).toBe(1);
  await deleteItem(c, "comment", cm.id);
  expect(await listComments(c, "notice", n, a)).toEqual([]);
});

test("없는 글에 댓글·좋아요·신고는 거부", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "김민준");
  expect(await addComment(c, { deviceId: a, parentType: "post", parentId: "nope", body: "x", anonymous: true })).toEqual({ ok: false, reason: "invalid" });
  await expect(toggleLike(c, a, "post", "nope")).rejects.toThrow();
  expect(await report(c, a, "post", "nope")).toEqual({ hidden: false }); // 없는 글 신고는 아무 일도 안 함
});

test("사감이 되살린 글은 신고가 처음부터 다시 쌓임", async () => {
  const c = await testDb();
  await setSetting(c, "report_threshold", 2);
  const a = await testStudent(c, "224", "김민준");
  const b = await testStudent(c);
  const r = await createPost(c, { deviceId: a, body: "x", anonymous: true, photos: [] });
  if (!r.ok) throw new Error();
  await report(c, a, "post", r.id);
  expect(await report(c, b, "post", r.id)).toEqual({ hidden: true });
  await setHidden(c, "post", r.id, false);
  expect(await report(c, a, "post", r.id)).toEqual({ hidden: false });
});
