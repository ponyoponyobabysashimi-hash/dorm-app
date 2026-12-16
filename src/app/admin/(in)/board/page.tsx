import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { answer, hideItem, removeItem } from "@/app/admin/actions";
import { PageHead, Section } from "@/components/Page";
import { Photos } from "@/components/Photos";
import { Reveal } from "@/components/Reveal";
import { Area, Submit } from "@/components/ui";
import { flagged, getPost, listComments, listPosts, type Mod } from "@/lib/board";
import { ago } from "@/lib/format";
import { needAdmin } from "@/lib/guard";

const MOD: Record<Mod, { label: string; variant: "neutral" | "success" | "warning" | "error" | "info" }> = {
  pending: { label: "AI 검사 중", variant: "info" },
  ok: { label: "AI 통과", variant: "success" },
  suspect: { label: "AI 의심", variant: "warning" },
  severe: { label: "AI 심각", variant: "error" },
  unchecked: { label: "AI 검사 안 됨", variant: "neutral" },
};
const by = (h?: string | null) => (h === "ai" ? "(AI)" : h === "reports" ? "(신고)" : "");

function Tools({ type, id, hidden }: { type: "post" | "comment"; id: string; hidden: boolean }) {
  return (
    <div className="row" style={{ alignItems: "flex-start" }}>
      <form action={hideItem}>
        <input type="hidden" name="type" value={type} /><input type="hidden" name="id" value={id} />
        <input type="hidden" name="hidden" value={hidden ? "0" : "1"} />
        <Submit label={hidden ? "되살리기" : "가리기"} variant="secondary" size="sm" />
      </form>
      <Reveal label="삭제">
        <form action={removeItem} className="row">
          <input type="hidden" name="type" value={type} /><input type="hidden" name="id" value={id} />
          <Text type="supporting" color="secondary">지우면 되돌릴 수 없어요.</Text>
          <Submit label="지우기" variant="destructive" size="sm" />
        </form>
      </Reveal>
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
      <main className="page">
        <PageHead back={{ href: "/admin/board", label: "게시판" }} />
        {!post ? <Card><EmptyState title="없는 글이에요" /></Card> : (
          <>
            <Card>
              <VStack gap={3}>
                <div className="row">
                  <Text weight="semibold">{post.realName}</Text>
                  {post.anonymous && <Badge label="익명으로 씀" />}
                  <Text type="supporting" color="secondary">{ago(post.createdAt)}</Text>
                  {post.mod && <Badge label={MOD[post.mod].label} variant={MOD[post.mod].variant} />}
                  {post.hidden && <Badge label={`가려짐${by(post.hiddenBy)}`} variant="error" />}
                </div>
                <Text display="block" as="p" size="lg"><span className="pre">{post.body}</span></Text>
                <Photos ids={post.photos} />
                <Text type="supporting" color="secondary">동의 {post.likeCount}, 댓글 {post.commentCount}</Text>
                <Tools type="post" id={post.id} hidden={!!post.hidden} />
              </VStack>
            </Card>
            <Card>
              <form action={answer}>
                <input type="hidden" name="id" value={post.id} />
                <VStack gap={3}>
                  <Area label={`공식 답변${post.answered ? " (이미 답함, 하나 더 달기)" : ""}`} name="body" maxLength={2000} required rows={4} placeholder="글쓴이와 동의한 학생에게 알림이 가요" />
                  <Submit label="답변 올리기" full />
                </VStack>
              </form>
            </Card>
            <Section title={`댓글 ${comments.length}`}>
              {comments.map((m) => (
                <Card key={m.id}>
                  <VStack gap={2}>
                    <div className="row">
                      <Text weight="semibold">{m.official ? "사감선생님(공식)" : m.realName}</Text>
                      {!m.official && m.author === "익명" && <Badge label="익명" />}
                      <Text type="supporting" color="secondary">{ago(m.createdAt)}</Text>
                      {m.mod && <Badge label={MOD[m.mod].label} variant={MOD[m.mod].variant} />}
                      {m.hidden && <Badge label="가려짐" variant="error" />}
                    </div>
                    <Text display="block" as="p"><span className="pre">{m.body}</span></Text>
                    <Tools type="comment" id={m.id} hidden={!!m.hidden} />
                  </VStack>
                </Card>
              ))}
            </Section>
          </>
        )}
      </main>
    );
  }

  const [flags, posts] = await Promise.all([flagged(c), listPosts(c, { sort: "new", viewer: "admin" })]);
  return (
    <main className="page wide">
      <PageHead title="게시판 관리" />
      <div className="cols">
        <Section title={`먼저 볼 것 ${flags.length}`}>
          {flags.length === 0 ? <Card><EmptyState isCompact title="AI나 신고로 걸린 글이 없어요" /></Card> : flags.map((f) => (
            <Card key={f.type + f.id}>
              <VStack gap={2}>
                <div className="row">
                  <Badge label={f.type === "post" ? "글" : "댓글"} />
                  <Badge label={MOD[f.mod].label} variant={MOD[f.mod].variant} />
                  {f.hidden && <Badge label={`가려짐${by(f.hiddenBy)}`} variant="error" />}
                  <Text type="supporting" color="secondary">{ago(f.createdAt)}</Text>
                </div>
                <Text display="block" as="p" maxLines={4}>{f.body}</Text>
                <div className="row" style={{ alignItems: "flex-start" }}>
                  {f.parentType === "notice" ? <Badge label="공지 댓글" /> : (
                    <Button size="sm" variant="ghost" href={`/admin/board?p=${f.type === "post" ? f.id : f.parentId}`} label={f.type === "post" ? "글 보기" : "원글 보기"} />
                  )}
                  <Tools type={f.type} id={f.id} hidden={f.hidden} />
                </div>
              </VStack>
            </Card>
          ))}
        </Section>
        <Section title="전체 글">
          <Card padding={1}>
            {posts.length === 0 ? <EmptyState isCompact title="아직 글이 없어요" /> : (
              <List hasDividers>
                {posts.map((x) => (
                  <ListItem
                    key={x.id} href={`/admin/board?p=${x.id}`}
                    label={<span style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{x.body}</span>}
                    description={`${x.realName}${x.anonymous ? "(익명)" : ""}, 동의 ${x.likeCount}, 댓글 ${x.commentCount}, ${ago(x.createdAt)}`}
                    endContent={x.hidden ? <Badge label="가려짐" variant="error" /> : x.answered ? <Badge label="답함" variant="success" /> : undefined}
                  />
                ))}
              </List>
            )}
          </Card>
        </Section>
      </div>
    </main>
  );
}
