import Link from "next/link";
import { notFound } from "next/navigation";
import { Comments } from "@/components/Comments";
import { Icon } from "@/components/Icon";
import { Photos } from "@/components/Photos";
import { LikeButton } from "@/components/Reactions";
import { listComments, listNotices } from "@/lib/board";
import { ago } from "@/lib/format";
import { needStudent } from "@/lib/guard";

export default async function NoticePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { c, deviceId } = await needStudent();
  const n = (await listNotices(c, deviceId)).find((x) => x.id === id);
  if (!n) notFound();
  const comments = await listComments(c, "notice", id, deviceId);
  return (
    <main>
      <header className="top"><Link href="/" className="back"><Icon name="back" />공지</Link></header>
      <article className="card">
        <h2>{n.title}</h2>
        <div className="meta" style={{ marginTop: 4 }}><span>사감선생님</span><span>{ago(n.createdAt)}</span></div>
        <p className="body" style={{ marginTop: 14, color: "var(--ink)" }}>{n.body}</p>
        <Photos ids={n.photos} />
        <div className="actions"><LikeButton type="notice" id={n.id} liked={n.liked} count={n.likeCount} /></div>
      </article>
      <Comments items={comments} parentType="notice" parentId={n.id} />
      <div style={{ height: 16 }} />
    </main>
  );
}
