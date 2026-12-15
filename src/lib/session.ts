import crypto from "node:crypto";
import { cookies, headers } from "next/headers";
import { safeEqual, sign, unsign } from "./crypto";

const DEV = "dorm_dev";
const PRE = "dorm_pre";
const ADMIN = "dorm_admin";
const YEAR = 60 * 60 * 24 * 365;
const opts = (maxAge: number) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: (process.env.APP_URL || "").startsWith("https://"),
  path: "/",
  maxAge,
});

/** 서명 쿠키의 기기 ID. 유효한지(코드 버전)는 deviceValid로 따로 본다. */
export async function currentDevice(): Promise<string | null> {
  return unsign((await cookies()).get(DEV)?.value);
}

export async function setDeviceCookie(id: string): Promise<void> {
  (await cookies()).set(DEV, sign(id), opts(YEAR));
}

// 비밀번호를 바꾸면 예전 사감 쿠키는 무효
const adminTag = () => crypto.createHash("sha256").update(`admin:${process.env.ADMIN_PASSWORD || ""}`).digest("base64url").slice(0, 16);

export async function isAdmin(): Promise<boolean> {
  if (!process.env.ADMIN_PASSWORD) return false;
  const v = unsign((await cookies()).get(ADMIN)?.value);
  return v === adminTag();
}

export async function adminLogin(pw: string): Promise<boolean> {
  const real = process.env.ADMIN_PASSWORD;
  if (!real || !safeEqual(pw, real)) return false;
  (await cookies()).set(ADMIN, sign(adminTag()), opts(60 * 60 * 24 * 30));
  return true;
}

export async function adminLogout(): Promise<void> {
  (await cookies()).delete(ADMIN);
}

/** 입장 코드 잠금 키: 기기 사전 쿠키 + IP. 사전 쿠키가 없으면 발급한다(서버 함수 안에서만 부를 것). */
export async function limitKeyFromRequest(): Promise<{ key: string; ip: string }> {
  const jar = await cookies();
  let pre = jar.get(PRE)?.value;
  if (!pre) {
    pre = crypto.randomUUID();
    jar.set(PRE, pre, opts(YEAR));
  }
  const ip = ((await headers()).get("x-forwarded-for") || "").split(",")[0].trim();
  return { key: `${pre}|${ip}`, ip };
}
