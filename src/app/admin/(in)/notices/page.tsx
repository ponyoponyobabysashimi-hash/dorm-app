import Link from "next/link";
import { removeNotice, saveNotice } from "@/app/admin/actions";
import { PhotoPicker } from "@/components/PhotoPicker";
import { SubmitButton } from "@/components/SubmitButton";
import { listNotices } from "@/lib/board";
import { ago } from "@/lib/format";
import { needAdmin } from "@/lib/guard";

const MSG: Record<string, { ok: boolean; text: string }> = {
  saved: { ok: true, text: "저장했어요. 새 공지는 학생들에게 알림이 가요." },
  deleted: { ok: true, text: "공지를 지웠어요." },
  invalid: { ok: false, text: "제목(100자까지)과 내용을 써 주세요." },
  photo: { ok: false, text: "사진을 올리지 못했어요. 4장까지, 한 장에 1.5MB까지예요." },
};

export default async function AdminNotices({ searchParams }: { searchParams: Promise<{ m?: string; e?: string }> }) {
  const { m, e } = await searchParams;
  const c = await needAdmin();
  const notices = await listNotices(c, "admin");
  const edit = e ? notices.find((n) => n.id === e) : undefined;
  const msg = m ? MSG[m] : undefined;

  return (
    <main>
      <header className="top"><h1>공지</h1></header>
      {msg && <p className={`notice${msg.ok ? "" : " error"}`} role="status">{msg.text}</p>}
      <form action={saveNotice} className="card stack" style={{ marginTop: 12 }} key={edit?.id ?? "new"}>
        <h2>{edit ? "공지 고치기" : "새 공지"}</h2>
        {edit && <input type="hidden" name="id" value={edit.id} />}
        {edit && <input type="hidden" name="keepPhotos" value={edit.photos.join(",")} />}
        <label className="field"><span>제목</span><input className="input" name="title" maxLength={100} required defaultValue={edit?.title} /></label>
        <label className="field"><span>내용</span><textarea className="textarea" name="body" maxLength={5000} required defaultValue={edit?.body} style={{ minHeight: 160 }} /></label>
        <PhotoPicker />
        {edit && edit.photos.length > 0 && <p className="meta" style={{ marginTop: 0 }}>새 사진을 고르지 않으면 원래 사진 {edit.photos.length}장을 그대로 둬요.</p>}
        <label className="check"><input type="checkbox" name="pinned" value="1" defaultChecked={edit?.pinned} />맨 위에 고정</label>
        <SubmitButton block>{edit ? "고친 내용 저장" : "올리기 (학생 전체 알림)"}</SubmitButton>
        {edit && <Link href="/admin/notices" className="btn ghost block">새 공지 쓰기로</Link>}
      </form>

      <div className="section-title">올린 공지 {notices.length}</div>
      {notices.length === 0 ? <p className="empty">아직 공지가 없어요.</p> : (
        <div className="list">
          {notices.map((n) => (
            <div key={n.id} className="wrap">
              <div style={{ minWidth: 0, flex: 1 }}>
                <div>{n.pinned && <span className="chip" style={{ marginRight: 6 }}>고정</span>}{n.title}</div>
                <div className="sub">{ago(n.createdAt)} · 좋아요 {n.likeCount} · 댓글 {n.commentCount}</div>
              </div>
              <Link className="btn small ghost" href={`/admin/notices?e=${n.id}`}>고치기</Link>
              <details className="reject">
                <summary className="btn small ghost">지우기</summary>
                <form action={removeNotice} className="reject-form">
                  <input type="hidden" name="id" value={n.id} />
                  <span className="sub" style={{ flex: 1 }}>댓글까지 함께 지워져요.</span>
                  <SubmitButton small kind="danger">지우기</SubmitButton>
                </form>
              </details>
            </div>
          ))}
        </div>
      )}
      <div style={{ height: 16 }} />
    </main>
  );
}
