import Link from "next/link";
import { Icon } from "@/components/Icon";
import { PostCard } from "@/components/PostCard";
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

  return (
    <main>
      <header className="top"><h1>청원</h1></header>
      <nav className="seg rooms-seg" aria-label="정렬">
        {SORTS.map((s) => (
          <Link key={s.id} href={s.id === "new" ? "/board" : `/board?sort=${s.id}`} replace aria-current={s.id === sort ? "page" : undefined}>{s.label}</Link>
        ))}
      </nav>
      <div style={{ height: 12 }} />
      {posts.length === 0 ? (
        <p className="empty">{sort === "answered" ? "아직 사감선생님이 답한 글이 없어요." : "첫 청원을 올려 보세요."}</p>
      ) : (
        <div className="feed">{posts.map((p) => <PostCard key={p.id} p={p} />)}</div>
      )}
      <div style={{ height: 88 }} />
      <Link href="/board/new" className="fab" aria-label="청원 쓰기"><Icon name="plus" size={26} /></Link>
    </main>
  );
}
