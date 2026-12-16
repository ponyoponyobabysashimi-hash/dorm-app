import { Badge } from "@astryxdesign/core/Badge";
import { Card } from "@astryxdesign/core/Card";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import type { CommentView } from "@/lib/board";
import { ago } from "@/lib/format";
import { writeComment } from "@/app/(student)/actions";
import { Section } from "./Page";
import { LikeButton, ReportButton } from "./Reactions";
import { Area, Check, Submit } from "./ui";

export function Comments({ items, parentType, parentId }: { items: CommentView[]; parentType: "notice" | "post"; parentId: string }) {
  return (
    <Section title={`댓글 ${items.length}`}>
      <Card>
        {items.length ? (
          <VStack gap={4}>
            {items.map((m) => (
              <div key={m.id} className={`post${m.official ? " official" : ""}`}>
                <div className="row">
                  <Text weight="semibold" color={m.official ? "accent" : "primary"}>{m.author}</Text>
                  {m.official && <Badge label="공식 답변" variant="info" />}
                  {m.selfReported && <Badge label="직접 적은 이름" />}
                  <Text type="supporting" color="secondary">{ago(m.createdAt)}</Text>
                </div>
                <Text display="block" as="p"><span className="pre">{m.body}</span></Text>
                {!m.official && (
                  <div className="row actions">
                    <LikeButton type="comment" id={m.id} liked={m.liked} count={m.likeCount} />
                    {!m.mine && <ReportButton type="comment" id={m.id} />}
                  </div>
                )}
              </div>
            ))}
          </VStack>
        ) : (
          <EmptyState isCompact title="첫 댓글을 남겨 보세요" />
        )}
      </Card>
      <Card>
        <form action={writeComment}>
          <input type="hidden" name="parentType" value={parentType} />
          <input type="hidden" name="parentId" value={parentId} />
          <VStack gap={3}>
            <Area label="댓글 쓰기" hideLabel name="body" maxLength={1000} required placeholder="댓글 쓰기" rows={2} />
            <div className="row" style={{ justifyContent: "space-between" }}>
              <Check label="익명" name="anonymous" checked description="사감선생님은 누가 썼는지 볼 수 있어요" />
              <Submit label="올리기" />
            </div>
          </VStack>
        </form>
      </Card>
    </Section>
  );
}
