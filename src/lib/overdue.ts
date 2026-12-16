import type { Client } from "@libsql/client";
import { OVERDUE_GRACE_MIN } from "@/config";
import { localDateTime } from "./format";
import { claimOverdue } from "./outings";
import { sendTo, sendToAdmin, type Sender } from "./push";

/** 돌아올 시간이 지났는데 복귀 확인이 안 된 학생을 사감과 그 학생에게 한 번 알린다. 알린 신청 수를 돌려준다 */
export async function notifyOverdue(c: Client, now: Date, send?: Sender): Promise<number> {
  const list = await claimOverdue(c, now, OVERDUE_GRACE_MIN);
  if (!list.length) return 0;
  const who = list.map((o) => `${o.roomNo}호 ${o.name}`);
  const body = who.length <= 3 ? who.join(", ") : `${who.slice(0, 3).join(", ")} 외 ${who.length - 3}명`;
  await sendToAdmin(c, { title: `복귀 시간이 지난 학생 ${list.length}명`, body, url: "/admin/rollcall", tag: "overdue" }, send).catch(() => 0);
  for (const o of list) {
    await sendTo(c, o.deviceId, { title: "돌아올 시간이 지났어요", body: `${localDateTime(o.returnAt)}까지 돌아오기로 했어요. 사감선생님께 알려 주세요.`, url: "/out", tag: "overdue" }, send).catch(() => 0);
  }
  return list.length;
}
