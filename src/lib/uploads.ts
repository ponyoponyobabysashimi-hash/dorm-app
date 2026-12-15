import crypto from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const MAX_BYTES = 1.5 * 1024 * 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const dir = () => process.env.UPLOAD_DIR || path.join(process.cwd(), "data", "uploads");

/** id는 uuid만 받아 경로 탈출을 막는다 */
export function uploadPath(id: string): string {
  if (!UUID.test(id)) throw new Error("잘못된 사진 id");
  return path.join(dir(), `${id}.jpg`);
}

export async function saveJpeg(bytes: Uint8Array): Promise<{ ok: true; id: string } | { ok: false; reason: "not_jpeg" | "too_big" }> {
  if (bytes.length < 3 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return { ok: false, reason: "not_jpeg" };
  if (bytes.length > MAX_BYTES) return { ok: false, reason: "too_big" };
  const id = crypto.randomUUID();
  await mkdir(dir(), { recursive: true });
  await writeFile(uploadPath(id), bytes);
  return { ok: true, id };
}

export async function readUpload(id: string): Promise<Buffer | null> {
  if (!UUID.test(id)) return null;
  try {
    return await readFile(uploadPath(id));
  } catch {
    return null;
  }
}

export const isUploadId = (id: string) => UUID.test(id);

/** 지운 글의 사진 파일 정리. 없는 파일은 넘어간다 */
export async function removeUploads(ids: string[]): Promise<void> {
  const { unlink } = await import("node:fs/promises");
  await Promise.all(ids.filter((id) => UUID.test(id)).map((id) => unlink(uploadPath(id)).catch(() => undefined)));
}
