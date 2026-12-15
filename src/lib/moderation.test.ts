import { afterEach, beforeEach, expect, test } from "vitest";
import { testDb, testStudent } from "./testdb";
import { createPost, addComment, listPosts, flagged } from "./board";
import { classify, moderateItem } from "./moderation";

const reply = (content: string, status = 200): typeof fetch =>
  (async () => new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status })) as typeof fetch;

beforeEach(() => {
  process.env.OPENROUTER_API_KEY = "k";
  process.env.OPENROUTER_MODEL = "test/model";
});
afterEach(() => {
  delete process.env.OPENROUTER_API_KEY;
});

test("키 없으면 unchecked, fetch 안 부름", async () => {
  delete process.env.OPENROUTER_API_KEY;
  let called = false;
  const f = (async () => { called = true; return new Response("{}"); }) as typeof fetch;
  expect(await classify("글", [], f)).toBe("unchecked");
  expect(called).toBe(false);
});

test("판정을 그대로 돌려줌, 코드 블록으로 감싸도 읽음", async () => {
  expect(await classify("글", [], reply('{"verdict":"ok","why":""}'))).toBe("ok");
  expect(await classify("글", [], reply('```json\n{"verdict":"suspect","why":"놀림"}\n```'))).toBe("suspect");
});

test("깨진 JSON·이상한 값·401·예외는 unchecked", async () => {
  expect(await classify("글", [], reply("음..."))).toBe("unchecked");
  expect(await classify("글", [], reply('{"verdict":"delete"}'))).toBe("unchecked");
  expect(await classify("글", [], reply("{}", 401))).toBe("unchecked");
  const boom = (async () => { throw new Error("timeout"); }) as typeof fetch;
  expect(await classify("글", [], boom)).toBe("unchecked");
});

test("요청에 학습 거부 설정과 사진이 들어감", async () => {
  let body: Record<string, unknown> = {};
  const f = (async (_u: unknown, init?: RequestInit) => {
    body = JSON.parse(String(init?.body));
    return new Response(JSON.stringify({ choices: [{ message: { content: '{"verdict":"ok"}' } }] }));
  }) as typeof fetch;
  await classify("글", [new Uint8Array([0xff, 0xd8, 0xff])], f);
  expect(body.provider).toEqual({ data_collection: "deny" });
  expect(body.model).toBe("test/model");
  expect(JSON.stringify(body.messages)).toContain("data:image/jpeg;base64,");
});

test("severe면 가리기만 하고 지우지 않음", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "김민준");
  const r = await createPost(c, { deviceId: a, body: "나쁜 글", anonymous: true, photos: [] });
  if (!r.ok) throw new Error();
  expect(await moderateItem(c, "post", r.id, reply('{"verdict":"severe"}'))).toBe("severe");
  expect(await listPosts(c, { sort: "new", viewer: a })).toEqual([]);
  const [p] = await listPosts(c, { sort: "new", viewer: "admin" });
  expect(p).toMatchObject({ hidden: true, hiddenBy: "ai", mod: "severe" });
});

test("suspect는 보이지만 걸린 목록에, ok는 그대로", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "김민준");
  const s = await createPost(c, { deviceId: a, body: "애매", anonymous: true, photos: [] });
  const k = await createPost(c, { deviceId: a, body: "정상", anonymous: true, photos: [] });
  if (!s.ok || !k.ok) throw new Error();
  await moderateItem(c, "post", s.id, reply('{"verdict":"suspect"}'));
  await moderateItem(c, "post", k.id, reply('{"verdict":"ok"}'));
  expect(await listPosts(c, { sort: "new", viewer: a })).toHaveLength(2);
  expect((await flagged(c)).map((f) => f.id)).toEqual([s.id]);
});

test("댓글도 검사됨", async () => {
  const c = await testDb();
  const a = await testStudent(c, "224", "김민준");
  const p = await createPost(c, { deviceId: a, body: "글", anonymous: true, photos: [] });
  if (!p.ok) throw new Error();
  const cm = await addComment(c, { deviceId: a, parentType: "post", parentId: p.id, body: "나쁜 댓글", anonymous: true });
  if (!cm.ok) throw new Error();
  expect(await moderateItem(c, "comment", cm.id, reply('{"verdict":"severe"}'))).toBe("severe");
  expect((await flagged(c))[0]).toMatchObject({ type: "comment", id: cm.id, hidden: true });
});
