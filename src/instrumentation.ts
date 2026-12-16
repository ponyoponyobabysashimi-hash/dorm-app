// 서버가 켜질 때 한 번, 그 뒤 24시간마다 오래된 예약·외출 기록을 지운다. 5분마다 미복귀 알림
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const g = globalThis as unknown as { __purge?: NodeJS.Timeout };
  if (g.__purge) return;
  const { ready } = await import("./lib/db");
  const { purge } = await import("./lib/cleanup");
  const { moderateItem } = await import("./lib/moderation");
  const tick = () =>
    ready()
      .then(async (c) => {
        // 서버가 꺼지는 바람에 AI 검사가 안 끝난 글·댓글을 다시 검사
        const old = new Date(Date.now() - 60_000).toISOString();
        for (const t of ["post", "comment"] as const) {
          const r = await c.execute({ sql: `SELECT id FROM ${t}s WHERE mod = 'pending' AND created_at < ?`, args: [old] });
          for (const x of r.rows) await moderateItem(c, t, String(x.id)).catch(() => undefined);
        }
        return purge(c, new Date());
      })
      .then((r) => console.log("[정리]", JSON.stringify(r)))
      .catch((e) => console.error("[정리 실패]", e));
  // 5분마다: 돌아올 시간이 지났는데 복귀 확인이 안 된 학생을 사감·학생에게 알림
  const { notifyOverdue } = await import("./lib/overdue");
  const overdue = () =>
    ready()
      .then((c) => notifyOverdue(c, new Date()))
      .catch((e) => console.error("[미복귀 알림 실패]", e));
  (g as { __overdue?: NodeJS.Timeout }).__overdue = setInterval(overdue, 5 * 60_000);
  g.__purge = setInterval(tick, 24 * 60 * 60_000);
  setTimeout(tick, 10_000);
}
