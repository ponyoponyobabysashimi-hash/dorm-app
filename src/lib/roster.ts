import type { Client } from "@libsql/client";
import { NAME, ROOM } from "./identity";

export type RosterRow = { room: string; name: string; grade: number | null };

/** 줄 나누기·쉼표(또는 탭) 나누기. 큰따옴표 안의 쉼표는 글자로 본다 */
function cells(line: string): string[] {
  const sep = line.includes("\t") ? "\t" : ",";
  const out: string[] = [];
  let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { out.push(cur.trim()); cur = ""; }
    else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

/** 호실,이름[,학년] CSV. 첫 줄이 머리글(호실·이름·학년)이면 칸 순서를 머리글대로 본다.
 *  한 줄이라도 틀리면 하나도 받지 않고 틀린 줄을 알려 준다(반쪽짜리 명단이 되지 않게). */
export function parseRoster(text: string): { ok: true; rows: RosterRow[] } | { ok: false; errors: string[] } {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).map((l, i) => ({ n: i + 1, l })).filter((x) => x.l.trim());
  if (!lines.length) return { ok: false, errors: ["내용이 없어요."] };
  let ri = 0, ni = 1, gi = 2;
  const first = cells(lines[0].l);
  if (first.some((c) => /호실|이름|학년/.test(c))) {
    ri = first.findIndex((c) => c.includes("호실")); ni = first.findIndex((c) => c.includes("이름")); gi = first.findIndex((c) => c.includes("학년"));
    if (ri < 0 || ni < 0) return { ok: false, errors: ["머리글에 '호실'과 '이름' 칸이 있어야 해요."] };
    lines.shift();
  }
  const rows: RosterRow[] = [];
  const seen = new Set<string>();
  const errors: string[] = [];
  for (const { n, l } of lines) {
    const c = cells(l);
    const room = (c[ri] ?? "").replace(/호$/, "").trim();
    const name = (c[ni] ?? "").trim().replace(/\s+/g, " ");
    const g = gi >= 0 ? (c[gi] ?? "").replace(/학년$/, "").trim() : "";
    if (!ROOM.test(room)) errors.push(`${n}번째 줄: 호실(${room || "빈칸"})은 101~699 같은 숫자여야 해요.`);
    else if (!NAME.test(name)) errors.push(`${n}번째 줄: 이름(${name || "빈칸"})은 한글·영문 10자까지예요.`);
    else if (g && !/^[1-3]$/.test(g)) errors.push(`${n}번째 줄: 학년(${g})은 1~3이어야 해요.`);
    else if (seen.has(`${room}|${name}`)) errors.push(`${n}번째 줄: ${room}호 ${name}이(가) 두 번 있어요.`);
    else { seen.add(`${room}|${name}`); rows.push({ room, name, grade: g ? Number(g) : null }); }
  }
  if (errors.length) return { ok: false, errors: errors.slice(0, 10).concat(errors.length > 10 ? [`…외 ${errors.length - 10}줄`] : []) };
  return { ok: true, rows };
}

/** 명단을 통째로 바꾼다(한 번에 하나도 안 남기고 새로 채움) */
export async function replaceRoster(c: Client, rows: RosterRow[]): Promise<void> {
  await c.batch(
    [
      "DELETE FROM roster",
      ...rows.map((r) => ({ sql: "INSERT INTO roster (room, name, grade) VALUES (?, ?, ?)", args: [r.room, r.name, r.grade] })),
    ],
    "write",
  );
}

export async function rosterCount(c: Client): Promise<number> {
  return Number((await c.execute("SELECT COUNT(*) AS n FROM roster")).rows[0].n);
}

/** 업로드한 파일 글자 풀기: UTF-8이 아니면(엑셀 한국어 CSV) EUC-KR(CP949)로 푼다 */
export function decodeCsv(bytes: Uint8Array): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("euc-kr").decode(bytes);
  }
}
