import Link from "next/link";
import { notFound } from "next/navigation";
import { Comments } from "@/components/Comments";
import { Icon } from "@/components/Icon";
import { PostCard } from "@/components/PostCard";
import { getPost, listComments } from "@/lib/board";
import { needStudent } from "@/lib/guard";

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { c, deviceId } = await needStudent();
  const p = await getPost(c, id, deviceId);
  if (!p) notFound();
  const all = await listComments(c, "post", id, deviceId);
  const comments = [...all.filter((m) => m.official), ...all.filter((m) => !m.official)];
  return (
    <main>
      <header className="top"><Link href="/board" className="back"><Icon name="back" />청원</Link></header>
      <div className="feed"><PostCard p={p} link={false} /></div>
      <Comments items={comments} parentType="post" parentId={p.id} />
      <div style={{ height: 16 }} />
    </main>
  );
}
