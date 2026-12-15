import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { beforeAll, expect, test } from "vitest";
import { readUpload, saveJpeg, uploadPath } from "./uploads";

beforeAll(() => {
  process.env.UPLOAD_DIR = mkdtempSync(path.join(tmpdir(), "dorm-up-"));
});
const jpeg = (size: number) => {
  const b = new Uint8Array(size);
  b.set([0xff, 0xd8, 0xff, 0xe0]);
  return b;
};

test("PNG는 not_jpeg", async () => {
  expect(await saveJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0]))).toEqual({ ok: false, reason: "not_jpeg" });
});

test("1.5MB 넘으면 too_big", async () => {
  expect(await saveJpeg(jpeg(1.5 * 1024 * 1024 + 1))).toEqual({ ok: false, reason: "too_big" });
});

test("정상 JPEG는 저장되고 다시 읽힘", async () => {
  const r = await saveJpeg(jpeg(1000));
  expect(r.ok).toBe(true);
  if (!r.ok) return;
  expect(existsSync(uploadPath(r.id))).toBe(true);
  expect(readFileSync(uploadPath(r.id)).length).toBe(1000);
  expect((await readUpload(r.id))?.length).toBe(1000);
});

test("경로 탈출 막기", async () => {
  expect(() => uploadPath("../x")).toThrow();
  expect(() => uploadPath("abc")).toThrow();
  expect(await readUpload("../../etc/passwd")).toBeNull();
});

test("없는 사진은 null", async () => {
  expect(await readUpload("00000000-0000-4000-8000-000000000000")).toBeNull();
});
