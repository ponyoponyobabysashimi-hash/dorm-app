import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Plus } from "lucide-react";
import { PageHead } from "@/components/Page";
import { PostCard } from "@/components/PostCard";
import { LinkTabs } from "@/components/ui";
import { listPosts } from "@/lib/board";
import { needStudent } from "@/lib/guard";

const SORTS = [
  { id: "new", label: "최신순" },
  { id: "top", label: "동의 많은 순" },
  { id: "answered", label: "답변 완료" },
] as const;

export default async function Board({ searchParams }: { searchParams: Promise<{ sort?: string }> }) {
  const { sort: q } = await searchParams;
  const sort = SORTS.find((s) => s.id === q)?.id ?? "new";
  const { c, deviceId } = await needStudent();
  const posts = await listPosts(c, { sort, viewer: deviceId });
  const write = <div className="fab"><Button href="/board/new" variant="primary" size="lg" label="청원 쓰기" icon={<Plus size="1em" aria-hidden />} /></div>;

  return (
    <main className="page">
      <PageHead title="청원" right={write} />
      <LinkTabs label="정렬" value={sort} tabs={SORTS.map((s) => ({ value: s.id, label: s.label, href: s.id === "new" ? "/board" : `/board?sort=${s.id}` }))} />
      {posts.length === 0 ? (
        <Card><EmptyState title={sort === "answered" ? "아직 사감선생님이 답한 글이 없어요" : "첫 청원을 올려 보세요"} description="동의가 많은 글은 사감선생님이 먼저 봐요." /></Card>
      ) : (
        posts.map((p) => <PostCard key={p.id} p={p} />)
      )}
    </main>
  );
}
