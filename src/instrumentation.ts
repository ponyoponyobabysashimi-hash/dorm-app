// 서버가 켜질 때 한 번, 그 뒤 24시간마다 오래된 예약·외출 기록을 지운다
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const g = globalThis as unknown as { __purge?: NodeJS.Timeout };
  if (g.__purge) return;
  const { ready } = await import("./lib/db");
  const { purge } = await import("./lib/cleanup");
  const tick = () =>
    ready()
      .then((c) => purge(c, new Date()))
      .then((r) => console.log("[정리]", JSON.stringify(r)))
      .catch((e) => console.error("[정리 실패]", e));
  g.__purge = setInterval(tick, 24 * 60 * 60_000);
  setTimeout(tick, 10_000);
}
