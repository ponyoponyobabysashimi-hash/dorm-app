import type { Client } from "@libsql/client";
import { sendToAdmin } from "./push";
import { readUpload } from "./uploads";

export type Verdict = "ok" | "suspect" | "severe" | "unchecked";

const PROMPT = `너는 한국 고등학교 기숙사 앱의 공개 게시판 검사원이다. 학생이 쓴 글(과 사진)을 보고 하나로 판정한다.
- severe: 학교폭력, 특정 학생을 공격·조롱·따돌림, 심한 욕설·혐오, 다른 학생을 몰래 찍은 사진, 개인 정보 노출
- suspect: 특정인을 놀리는 것 같은 글, 불가능하거나 말도 안 되는 요청, 장난·도배·의미 없는 글, 이상한 글
- ok: 그 밖의 모든 글. 진지한 요청은 무리해 보여도 ok 또는 suspect까지만. 기숙사 생활 불만, 건의, 질문은 ok.
한국어 은어·초성·돌려 말하기도 살핀다. 확신이 없으면 한 단계 낮게 판정한다.
반드시 JSON 하나만 답한다: {"verdict":"ok|suspect|severe","why":"짧은 이유"}`;

/** 실패·키 없음·이상한 응답은 모두 unchecked. 글은 그대로 올라가고 사감 화면에 "검사 안 됨"으로 뜬다. */
export async function classify(text: string, images: Uint8Array[], f: typeof fetch = fetch): Promise<Verdict> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) return "unchecked";
  try {
    const res = await f("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL || "qwen/qwen3-vl-8b-instruct",
        provider: { data_collection: "deny" }, // 학습에 쓰지 않는 공급자만
        temperature: 0,
        messages: [
          { role: "system", content: PROMPT },
          {
            role: "user",
            content: [
              { type: "text", text: text.slice(0, 4000) },
              ...images.map((b) => ({ type: "image_url", image_url: { url: `data:image/jpeg;base64,${Buffer.from(b).toString("base64")}` } })),
            ],
          },
        ],
      }),
    });
    if (!res.ok) return "unchecked";
    const content = String((await res.json())?.choices?.[0]?.message?.content ?? "");
    const json = content.match(/\{[\s\S]*\}/)?.[0];
    const v = json ? JSON.parse(json).verdict : null;
    return v === "ok" || v === "suspect" || v === "severe" ? v : "unchecked";
  } catch {
    return "unchecked";
  }
}

/** 글·댓글 하나를 검사해 저장. severe면 가림(삭제는 절대 안 함), suspect·severe면 사감 알림. */
export async function moderateItem(c: Client, type: "post" | "comment", id: string, f: typeof fetch = fetch): Promise<Verdict> {
  const t = type === "post" ? "posts" : "comments";
  const r = await c.execute({ sql: `SELECT body, ${type === "post" ? "photos" : "'[]' AS photos"} FROM ${t} WHERE id = ?`, args: [id] });
  if (!r.rows.length) return "unchecked";
  const photoIds: string[] = JSON.parse(String(r.rows[0].photos));
  const images = (await Promise.all(photoIds.map(readUpload))).filter((b): b is Buffer => b !== null);
  const v = await classify(String(r.rows[0].body), images, f);
  await c.execute({
    sql: v === "severe"
      ? `UPDATE ${t} SET mod = ?, hidden = 1, hidden_by = 'ai' WHERE id = ?`
      : `UPDATE ${t} SET mod = ? WHERE id = ?`,
    args: [v, id],
  });
  if (v === "suspect" || v === "severe") {
    await sendToAdmin(c, {
      title: v === "severe" ? "AI가 글을 가렸어요" : "확인이 필요한 글이 있어요",
      body: String(r.rows[0].body).slice(0, 60),
      url: "/admin/board",
      tag: "mod",
    }).catch(() => 0);
  }
  return v;
}
