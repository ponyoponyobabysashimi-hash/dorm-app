import webpush from "web-push";
import type { Client } from "@libsql/client";

export type Payload = { title: string; body: string; url?: string; tag?: string };
export type PushSub = { endpoint: string; keys: { p256dh: string; auth: string } };
export type Sender = (sub: PushSub, json: string) => Promise<void>;

const keysReady = () => !!(process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);

const webPushSender: Sender = async (sub, json) => {
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || process.env.APP_URL || "mailto:admin@example.com", process.env.VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  await webpush.sendNotification(sub, json, { TTL: 24 * 3600 });
};

export async function saveSub(c: Client, who: string, sub: PushSub): Promise<void> {
  await c.execute({
    sql: `INSERT INTO push_subs (endpoint, who, p256dh, auth, created_at) VALUES (?, ?, ?, ?, ?)
          ON CONFLICT(endpoint) DO UPDATE SET who = excluded.who, p256dh = excluded.p256dh, auth = excluded.auth`,
    args: [sub.endpoint, who, sub.keys.p256dh, sub.keys.auth, new Date().toISOString()],
  });
}

async function deliver(c: Client, where: string, args: string[], p: Payload, send: Sender): Promise<number> {
  if (!keysReady()) return 0;
  const r = await c.execute({ sql: `SELECT endpoint, p256dh, auth, created_at FROM push_subs WHERE ${where}`, args });
  const json = JSON.stringify(p);
  let ok = 0;
  await Promise.all(
    r.rows.map(async (s) => {
      try {
        await send({ endpoint: String(s.endpoint), keys: { p256dh: String(s.p256dh), auth: String(s.auth) } }, json);
        ok++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        // 410 = 알림 끔. 404는 막 만든 구독에서도 잠깐 날 수 있어서 10분 지난 것만 지운다.
        const old = Date.now() - new Date(String(s.created_at)).getTime() > 10 * 60_000;
        if (code === 410 || (code === 404 && old)) await c.execute({ sql: "DELETE FROM push_subs WHERE endpoint = ?", args: [String(s.endpoint)] });
      }
    }),
  );
  return ok;
}

export const sendTo = (c: Client, who: string, p: Payload, send: Sender = webPushSender) => deliver(c, "who = ?", [who], p, send);

export async function sendToMany(c: Client, whos: string[], p: Payload, send: Sender = webPushSender): Promise<number> {
  let n = 0;
  for (const w of new Set(whos)) n += await sendTo(c, w, p, send);
  return n;
}

export const sendToAllStudents = (c: Client, p: Payload, send: Sender = webPushSender) => deliver(c, "who != 'admin'", [], p, send);
export const sendToAdmin = (c: Client, p: Payload, send: Sender = webPushSender) => deliver(c, "who = 'admin'", [], p, send);
