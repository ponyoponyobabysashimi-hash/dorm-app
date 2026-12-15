import Link from "next/link";
import type { PostView } from "@/lib/board";
import { ago } from "@/lib/format";
import { Icon } from "./Icon";
import { Photos } from "./Photos";
import { LikeButton, ReportButton } from "./Reactions";

export function PostCard({ p, link = true }: { p: PostView; link?: boolean }) {
  const text = <p className="text">{p.body}</p>;
  return (
    <article className="post">
      <div className="who">
        <b>{p.author}</b>
        {p.selfReported && <span className="self">직접 적은 이름</span>}
        <span className="time">{ago(p.createdAt)}</span>
        {p.answered && <span className="chip">답변 완료</span>}
      </div>
      {link ? <Link href={`/board/${p.id}`}>{text}</Link> : text}
      <Photos ids={p.photos} />
      <div className="actions">
        <LikeButton type="post" id={p.id} liked={p.liked} count={p.likeCount} label="동의" />
        <Link href={`/board/${p.id}`} className="link-btn" aria-label={`댓글 ${p.commentCount}`}>
          <Icon name="comment" size={18} /><span className="num">{p.commentCount}</span>
        </Link>
        {!p.mine && <ReportButton type="post" id={p.id} />}
      </div>
    </article>
  );
}
