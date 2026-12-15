import { withdrawOuting, applyOuting } from "@/app/(student)/actions";
import { SubmitButton } from "@/components/SubmitButton";
import { localDateTime } from "@/lib/format";
import { needStudent } from "@/lib/guard";
import { myOutings } from "@/lib/outings";
import { kstLocal } from "@/lib/time";

const MSG: Record<string, { ok: boolean; text: string }> = {
  sent: { ok: true, text: "신청했어요. 사감선생님이 거절하지 않으면 그대로 접수돼요." },
  cancelled: { ok: true, text: "신청을 취소했어요." },
  cancel_failed: { ok: false, text: "취소하지 못했어요. 이미 거절됐거나 지난 신청이에요." },
  invalid: { ok: false, text: "사유와 시간을 확인해 주세요. 돌아오는 시간은 나가는 시간보다 늦어야 해요." },
  no_identity: { ok: false, text: "호실과 이름을 먼저 정해 주세요." },
};

export default async function OutPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { c, deviceId, me } = await needStudent();
  const list = (await myOutings(c, deviceId)).filter((o) => o.status !== "cancelled").slice(0, 20);
  const nowLocal = kstLocal(new Date());
  const msg = m ? MSG[m] : undefined;

  return (
    <main>
      <header className="top"><h1>외출·외박 신청</h1></header>
      {msg && <p className={`notice${msg.ok ? "" : " error"}`} role="status">{msg.text}</p>}

      <form action={applyOuting} className="card stack" style={{ marginTop: 12 }}>
        <div className="field">
          <span>신청하는 사람</span>
          <div className="input" style={{ background: "var(--fill)", color: "var(--ink-2)" }}>{me.room}호 {me.name}</div>
        </div>
        <div className="seg" role="radiogroup" aria-label="구분">
          <label><input type="radio" name="kind" value="외출" defaultChecked />외출</label>
          <label><input type="radio" name="kind" value="외박" />외박</label>
        </div>
        <label className="field">
          <span>사유</span>
          <input className="input" name="reason" maxLength={200} required placeholder="예: 병원 진료" />
        </label>
        <>
          <label className="field">
            <span>나가는 시간</span>
            <input className="input" type="datetime-local" name="leaveAt" required min={nowLocal.slice(0, 10) + "T00:00"} />
          </label>
          <label className="field">
            <span>돌아오는 시간</span>
            <input className="input" type="datetime-local" name="returnAt" required min={nowLocal.slice(0, 10) + "T00:00"} />
          </label>
        </>
        <SubmitButton block>신청하기</SubmitButton>
      </form>

      <div className="section-title">내 신청</div>
      {list.length === 0 ? (
        <p className="empty">아직 신청한 적이 없어요.</p>
      ) : (
        <div className="list">
          {list.map((o) => (
            <div key={o.id}>
              <div style={{ minWidth: 0 }}>
                <div><b>{o.kind}</b> · {o.reason}</div>
                <div className="sub">{localDateTime(o.leaveAt)} → {localDateTime(o.returnAt)}</div>
                {o.status === "rejected" && <div className="reason">거절 이유: {o.rejectReason}</div>}
              </div>
              {o.status === "rejected" ? (
                <span className="chip red">거절됨</span>
              ) : o.returnAt > nowLocal ? (
                <form action={withdrawOuting}>
                  <input type="hidden" name="id" value={o.id} />
                  <SubmitButton small kind="ghost">취소</SubmitButton>
                </form>
              ) : (
                <span className="chip gray">지난 신청</span>
              )}
            </div>
          ))}
        </div>
      )}
      <div style={{ height: 16 }} />
    </main>
  );
}
