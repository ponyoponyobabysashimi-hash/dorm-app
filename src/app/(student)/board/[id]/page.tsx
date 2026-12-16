import { notFound } from "next/navigation";
import { Comments } from "@/components/Comments";
import { PageHead } from "@/components/Page";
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
    <main className="page">
      <PageHead back={{ href: "/board", label: "청원" }} />
      <PostCard p={p} link={false} />
      <Comments items={comments} parentType="post" parentId={p.id} />
    </main>
  );
}
