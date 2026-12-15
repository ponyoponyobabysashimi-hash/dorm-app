import { sendMessage } from "@/app/(student)/actions";
import { Photos } from "@/components/Photos";
import { PhotoPicker } from "@/components/PhotoPicker";
import { SubmitButton } from "@/components/SubmitButton";
import { myThread } from "@/lib/complaints";
import { ago } from "@/lib/format";
import { needStudent } from "@/lib/guard";

const MSG: Record<string, string> = {
  invalid: "내용을 1~2000자로 써 주세요.",
  photo: "사진을 올리지 못했어요. JPEG 사진 4장까지, 한 장에 1.5MB까지예요.",
  no_identity: "호실과 이름을 먼저 정해 주세요.",
};

export default async function Me({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const { m } = await searchParams;
  const { c, deviceId, me } = await needStudent();
  const msgs = await myThread(c, deviceId);
  return (
    <main>
      <header className="top"><h1>사감선생님께</h1><span className="me">{me.room}호 {me.name}</span></header>
      <p className="notice">여기 쓴 글은 사감선생님만 봐요. 이름({me.room}호 {me.name})이 함께 전해져요.</p>
      {m && MSG[m] && <p className="notice error" role="alert">{MSG[m]}</p>}
      <div className="chat" aria-live="polite">
        {msgs.length === 0 && <p className="empty" style={{ margin: "12px 0" }}>궁금한 점이나 불편한 점을 편하게 적어 주세요.</p>}
        {msgs.map((x) => (
          <div key={x.id} className={`bubble ${x.fromAdmin ? "them" : "me"}`}>
            {x.body}
            <Photos ids={x.photos} />
            <span className="t">{x.fromAdmin ? "사감선생님 · " : ""}{ago(x.createdAt)}</span>
          </div>
        ))}
      </div>
      <form action={sendMessage} className="composer" style={{ flexDirection: "column", alignItems: "stretch" }}>
        <PhotoPicker />
        <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
          <textarea className="textarea" name="body" maxLength={2000} required placeholder="메시지 쓰기" aria-label="메시지" style={{ flex: 1 }} />
          <SubmitButton>보내기</SubmitButton>
        </div>
      </form>
    </main>
  );
}
