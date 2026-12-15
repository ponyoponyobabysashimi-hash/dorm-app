import { saveNumbers, saveSlots, setEntryCode, unbind } from "@/app/admin/actions";
import { SubmitButton } from "@/components/SubmitButton";
import { needAdmin } from "@/lib/guard";
import { findDevicesByName } from "@/lib/identity";
import { ROOMS, type RoomId } from "@/lib/rooms";
import { getSetting } from "@/lib/settings";

const MSG: Record<string, { ok: boolean; text: string }> = {
  code_saved: { ok: true, text: "입장 코드를 바꿨어요. 모든 학생이 새 코드를 한 번 넣어야 해요(등록한 이름은 그대로)." },
  code_invalid: { ok: false, text: "입장 코드는 숫자 4~12자리로 정해 주세요." },
  slots_saved: { ok: true, text: "시간대를 저장했어요." },
  slots_invalid: { ok: false, text: "시간대를 확인해 주세요. 시각은 09:00처럼, 끝은 시작보다 늦게, 새벽 2시까지예요." },
  num_saved: { ok: true, text: "저장했어요." },
  num_invalid: { ok: false, text: "숫자를 확인해 주세요." },
  unbound: { ok: true, text: "이름 묶음을 풀었어요. 그 학생은 다음에 열 때 호실·이름을 다시 정해요." },
};

export default async function AdminSettings({ searchParams }: { searchParams: Promise<{ m?: string; q?: string }> }) {
  const { m, q } = await searchParams;
  const c = await needAdmin();
  const [slots, cap, th] = await Promise.all([getSetting(c, "slots"), getSetting(c, "gym_capacity"), getSetting(c, "report_threshold")]);
  const found = q?.trim() ? await findDevicesByName(c, q.trim()) : [];
  const msg = m ? MSG[m] : undefined;

  return (
    <main>
      <header className="top"><h1>설정</h1></header>
      {msg && <p className={`notice${msg.ok ? "" : " error"}`} role="status">{msg.text}</p>}

      <div className="section-title">입장 코드</div>
      <form action={setEntryCode} className="card stack">
        <label className="field"><span>새 코드 (숫자 4~12자리)</span>
          <input className="input num" name="code" inputMode="numeric" pattern="\d{4,12}" maxLength={12} required autoComplete="off" />
        </label>
        <p className="meta" style={{ marginTop: 0 }}>바꾸면 모든 학생 기기가 새 코드를 한 번 다시 넣어야 해요. 등록한 호실·이름은 그대로예요.</p>
        <SubmitButton block kind="danger">코드 바꾸기</SubmitButton>
      </form>

      <div className="section-title">특별실 시간대</div>
      {(Object.keys(ROOMS) as RoomId[]).map((r) => (
        <form key={r} action={saveSlots} className="card stack">
          <h2>{ROOMS[r].label}</h2>
          <input type="hidden" name="room" value={r} />
          {[...slots[r], { id: "new1", start: "", end: "" }, { id: "new2", start: "", end: "" }].map((s) => (
            <div key={s.id} className="slot-row">
              <input className="input" type="time" name="start" defaultValue={s.start} aria-label="시작" />
              <span>~</span>
              <input className="input" type="time" name="end" defaultValue={s.end} aria-label="끝" />
            </div>
          ))}
          <p className="meta" style={{ marginTop: 0 }}>빈 칸에 쓰면 추가, 두 칸을 다 지우면 삭제돼요. 06:50보다 이른 시각(예: 00:00~02:00)은 밤늦은 시간대로 봐요.</p>
          <SubmitButton block>{ROOMS[r].label} 저장</SubmitButton>
        </form>
      ))}

      <div className="section-title">숫자</div>
      <form action={saveNumbers} className="card stack">
        <label className="field"><span>체력단련실 시간대별 정원 (0 = 제한 없음)</span>
          <input className="input num" type="number" name="gym_capacity" min={0} max={200} defaultValue={cap} required />
        </label>
        <label className="field"><span>신고 몇 번이면 자동으로 가릴까요</span>
          <input className="input num" type="number" name="report_threshold" min={1} max={100} defaultValue={th} required />
        </label>
        <SubmitButton block>저장</SubmitButton>
      </form>

      <div className="section-title">이름 묶음 풀기</div>
      <form className="card stack" method="get">
        <label className="field"><span>이름이나 호실로 찾기</span>
          <input className="input" name="q" defaultValue={q} placeholder="예: 김민준 또는 224" />
        </label>
        <SubmitButton block kind="ghost">찾기</SubmitButton>
      </form>
      {q && (found.length === 0 ? <p className="empty" style={{ marginTop: 12 }}>찾은 학생이 없어요.</p> : (
        <div className="list" style={{ marginTop: 12 }}>
          {found.map((x) => (
            <div key={x.deviceId}>
              <span>{x.room}호 {x.name}</span>
              <form action={unbind}>
                <input type="hidden" name="deviceId" value={x.deviceId} />
                <input type="hidden" name="q" value={q} />
                <SubmitButton small kind="danger">풀기</SubmitButton>
              </form>
            </div>
          ))}
        </div>
      ))}
      <div style={{ height: 16 }} />
    </main>
  );
}
