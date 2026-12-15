import Link from "next/link";
import { reply } from "@/app/admin/actions";
import { Photos } from "@/components/Photos";
import { SubmitButton } from "@/components/SubmitButton";
import { adminThread, adminThreads } from "@/lib/complaints";
import { ago } from "@/lib/format";
import { needAdmin } from "@/lib/guard";

export default async function AdminComplaints({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  const { d } = await searchParams;
  const c = await needAdmin();
  const threads = await adminThreads(c);

  if (d) {
    const t = threads.find((x) => x.deviceId === d);
    const msgs = await adminThread(c, d);
    return (
      <main>
        <header className="top">
          <Link href="/admin/complaints" className="back">← 민원</Link>
          <span className="me">{t ? `${t.roomNo}호 ${t.name}` : ""}</span>
        </header>
        <div className="chat">
          {msgs.map((x) => (
            <div key={x.id} className={`bubble ${x.fromAdmin ? "me" : "them"}`}>
              {x.body}
              <Photos ids={x.photos} />
              <span className="t">{ago(x.createdAt)}</span>
            </div>
          ))}
        </div>
        <form action={reply} className="composer">
          <input type="hidden" name="deviceId" value={d} />
          <textarea className="textarea" name="body" maxLength={2000} required placeholder="답장 쓰기" aria-label="답장" style={{ flex: 1 }} />
          <SubmitButton>보내기</SubmitButton>
        </form>
      </main>
    );
  }

  return (
    <main>
      <header className="top"><h1>1:1 민원</h1></header>
      {threads.length === 0 ? <p className="empty">아직 받은 민원이 없어요.</p> : (
        <div className="list">
          {threads.map((t) => (
            <Link key={t.deviceId} href={`/admin/complaints?d=${encodeURIComponent(t.deviceId)}`}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div><b>{t.roomNo}호 {t.name}</b></div>
                <div className="sub" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.lastBody} · {ago(t.lastAt)}</div>
              </div>
              {t.unread > 0 && <span className="chip red">새 {t.unread}</span>}
            </Link>
          ))}
        </div>
      )}
    </main>
  );
}
