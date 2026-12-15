import { ready } from "@/lib/db";
import { deviceValid } from "@/lib/access";
import { currentDevice, isAdmin } from "@/lib/session";
import { photoAllowed } from "@/lib/board";
import { readUpload } from "@/lib/uploads";

// 사진은 사감, 또는 그 사진이 붙은 글을 볼 수 있는 학생 기기만 (가린 글·남의 민원 사진은 막음)
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const c = await ready();
  const dev = await currentDevice();
  const viewer = (await isAdmin()) ? "admin" : dev !== null && (await deviceValid(c, dev)) ? dev : null;
  if (!viewer || !(await photoAllowed(c, id, viewer))) return new Response("forbidden", { status: 403 });
  const bytes = await readUpload(id);
  if (!bytes) return new Response("not found", { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=300", "X-Content-Type-Options": "nosniff" },
  });
}
