import type { CommentView } from "@/lib/board";
import { ago } from "@/lib/format";
import { writeComment } from "@/app/(student)/actions";
import { LikeButton, ReportButton } from "./Reactions";
import { SubmitButton } from "./SubmitButton";

export function Comments({ items, parentType, parentId }: { items: CommentView[]; parentType: "notice" | "post"; parentId: string }) {
  return (
    <>
      <div className="section-title">댓글 {items.length}</div>
      {items.length ? (
        <div className="feed">
          {items.map((m) => (
            <div key={m.id} className="post">
              <div className={m.official ? "official" : undefined}>
                <div className="who"><b>{m.author}</b>{m.selfReported && <span className="self">직접 적은 이름</span>}<span className="time">{ago(m.createdAt)}</span></div>
                <p className="text">{m.body}</p>
                {!m.official && (
                  <div className="actions">
                    <LikeButton type="comment" id={m.id} liked={m.liked} count={m.likeCount} />
                    {!m.mine && <ReportButton type="comment" id={m.id} />}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="empty">첫 댓글을 남겨 보세요.</p>
      )}
      <form action={writeComment} className="card" style={{ marginTop: 12 }}>
        <input type="hidden" name="parentType" value={parentType} />
        <input type="hidden" name="parentId" value={parentId} />
        <textarea className="textarea" name="body" maxLength={1000} required placeholder="댓글 쓰기" style={{ minHeight: 80 }} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 10 }}>
          <label className="check"><input type="checkbox" name="anonymous" value="1" defaultChecked />익명 <span className="sub" style={{ fontSize: 12, color: "var(--ink-3)" }}>(사감선생님은 누가 썼는지 볼 수 있어요)</span></label>
          <SubmitButton small>올리기</SubmitButton>
        </div>
      </form>
    </>
  );
}
