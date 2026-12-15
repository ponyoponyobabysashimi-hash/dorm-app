import { ready } from "@/lib/db";
import { deviceValid } from "@/lib/access";
import { currentDevice, isAdmin } from "@/lib/session";
import { readUpload } from "@/lib/uploads";

// 사진은 입장한 기기나 사감만 본다 (학교 밖 사람 차단)
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const dev = await currentDevice();
  const allowed = (await isAdmin()) || (dev !== null && (await deviceValid(await ready(), dev)));
  if (!allowed) return new Response("forbidden", { status: 403 });
  const bytes = await readUpload(id);
  if (!bytes) return new Response("not found", { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
}
