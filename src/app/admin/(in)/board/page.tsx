import Link from "next/link";
import { answer, hideItem, removeItem } from "@/app/admin/actions";
import { Photos } from "@/components/Photos";
import { SubmitButton } from "@/components/SubmitButton";
import { flagged, getPost, listComments, listPosts, type Mod } from "@/lib/board";
import { ago } from "@/lib/format";
import { needAdmin } from "@/lib/guard";

const MOD: Record<Mod, string> = { pending: "AI 검사 중", ok: "AI 통과", suspect: "AI 의심", severe: "AI 심각", unchecked: "AI 검사 안 됨" };

function Tools({ type, id, hidden }: { type: "post" | "comment"; id: string; hidden: boolean }) {
  return (
    <div className="actions" style={{ gap: 8 }}>
      <form action={hideItem}>
        <input type="hidden" name="type" value={type} /><input type="hidden" name="id" value={id} />
        <input type="hidden" name="hidden" value={hidden ? "0" : "1"} />
        <SubmitButton small kind="ghost">{hidden ? "되살리기" : "가리기"}</SubmitButton>
      </form>
      <details className="reject">
        <summary className="btn small ghost">삭제</summary>
        <form action={removeItem} className="reject-form">
          <input type="hidden" name="type" value={type} /><input type="hidden" name="id" value={id} />
          <span className="sub" style={{ flex: 1 }}>지우면 되돌릴 수 없어요.</span>
          <SubmitButton small kind="danger">지우기</SubmitButton>
        </form>
      </details>
    </div>
  );
}

export default async function AdminBoard({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const { p } = await searchParams;
  const c = await needAdmin();

  if (p) {
    const post = await getPost(c, p, "admin");
    const comments = post ? await listComments(c, "post", p, "admin") : [];
    return (
      <main>
        <header className="top"><Link href="/admin/board" className="back">← 게시판</Link></header>
        {!post ? <p className="empty">없는 글이에요.</p> : (
          <>
            <article className="card">
              <div className="meta" style={{ marginTop: 0 }}>
                <b style={{ color: "var(--ink)" }}>{post.realName}</b>{post.anonymous && <span className="chip gray">익명으로 씀</span>}
                <span>{ago(post.createdAt)}</span><span className="mod">{post.mod && MOD[post.mod]}</span>
                {post.hidden && <span className="chip red">가려짐{post.hiddenBy === "ai" ? "(AI)" : post.hiddenBy === "reports" ? "(신고)" : ""}</span>}
              </div>
              <p className="body" style={{ color: "var(--ink)" }}>{post.body}</p>
              <Photos ids={post.photos} />
              <div className="meta"><span>동의 {post.likeCount}</span><span>댓글 {post.commentCount}</span></div>
              <Tools type="post" id={post.id} hidden={!!post.hidden} />
            </article>
            <form action={answer} className="card stack">
              <input type="hidden" name="id" value={post.id} />
              <label className="field"><span>공식 답변 {post.answered && "(이미 답함, 하나 더 달기)"}</span>
                <textarea className="textarea" name="body" maxLength={2000} required placeholder="글쓴이와 동의한 학생에게 알림이 가요" />
              </label>
              <SubmitButton block>답변 올리기</SubmitButton>
            </form>
            <div className="section-title">댓글 {comments.length}</div>
            {comments.map((m) => (
              <div key={m.id} className="card">
                <div className="meta" style={{ marginTop: 0 }}>
                  <b style={{ color: "var(--ink)" }}>{m.official ? "사감선생님(공식)" : m.realName}</b>
                  {!m.official && m.author === "익명" && <span className="chip gray">익명</span>}
                  <span>{ago(m.createdAt)}</span>{m.mod && <span className="mod">{MOD[m.mod]}</span>}
                  {m.hidden && <span className="chip red">가려짐</span>}
                </div>
                <p className="body" style={{ color: "var(--ink)" }}>{m.body}</p>
                <Tools type="comment" id={m.id} hidden={!!m.hidden} />
              </div>
            ))}
          </>
        )}
        <div style={{ height: 16 }} />
      </main>
    );
  }

  const [flags, posts] = await Promise.all([flagged(c), listPosts(c, { sort: "new", viewer: "admin" })]);
  const urgent = flags;
  return (
    <main>
      <header className="top"><h1>게시판 관리</h1></header>
      <div className="section-title">먼저 볼 것 {urgent.length}</div>
      {urgent.length === 0 ? <p className="empty">AI나 신고로 걸린 글이 없어요.</p> : urgent.map((f) => (
        <div key={f.type + f.id} className="card">
          <div className="meta" style={{ marginTop: 0 }}>
            <span className="chip gray">{f.type === "post" ? "글" : "댓글"}</span>
            <span className="mod">{MOD[f.mod]}</span>
            {f.hidden && <span className="chip red">가려짐{f.hiddenBy === "ai" ? "(AI)" : f.hiddenBy === "reports" ? "(신고)" : ""}</span>}
            <span>{ago(f.createdAt)}</span>
          </div>
          <p className="body" style={{ color: "var(--ink)", display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{f.body}</p>
          <div className="actions" style={{ gap: 8 }}>
            {f.parentType === "notice" ? <span className="chip gray">공지 댓글</span> : (
              <Link className="btn small ghost" href={`/admin/board?p=${f.type === "post" ? f.id : f.parentId}`}>{f.type === "post" ? "글 보기" : "원글 보기"}</Link>
            )}
          </div>
          <Tools type={f.type} id={f.id} hidden={f.hidden} />
        </div>
      ))}
      <div className="section-title">전체 글</div>
      {posts.length === 0 ? <p className="empty">아직 글이 없어요.</p> : (
        <div className="list">
          {posts.map((x) => (
            <Link key={x.id} href={`/admin/board?p=${x.id}`}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.body}</div>
                <div className="sub">{x.realName}{x.anonymous ? "(익명)" : ""}, 동의 {x.likeCount}, 댓글 {x.commentCount}, {ago(x.createdAt)}</div>
              </div>
              {x.hidden ? <span className="chip red">가려짐</span> : x.answered ? <span className="chip">답함</span> : null}
            </Link>
          ))}
        </div>
      )}
      <div style={{ height: 16 }} />
    </main>
  );
}
