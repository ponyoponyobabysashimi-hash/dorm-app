import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { notFound } from "next/navigation";
import { Comments } from "@/components/Comments";
import { PageHead } from "@/components/Page";
import { Photos } from "@/components/Photos";
import { LikeButton } from "@/components/Reactions";
import { getNotice, listComments } from "@/lib/board";
import { ago } from "@/lib/format";
import { needStudent } from "@/lib/guard";

export default async function NoticePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { c, deviceId } = await needStudent();
  const n = await getNotice(c, id, deviceId);
  if (!n) notFound();
  const comments = await listComments(c, "notice", id, deviceId);
  return (
    <main className="page">
      <PageHead back={{ href: "/", label: "공지" }} />
      <Card>
        <VStack gap={3}>
          <Heading level={1} type="display-3">{n.title}</Heading>
          <Text type="supporting" color="secondary">사감선생님, {ago(n.createdAt)}</Text>
          <Text display="block" as="p" size="lg"><span className="pre">{n.body}</span></Text>
          <Photos ids={n.photos} />
          <div className="row actions" style={{ marginLeft: -8 }}><LikeButton type="notice" id={n.id} liked={n.liked} count={n.likeCount} /></div>
        </VStack>
      </Card>
      <Comments items={comments} parentType="notice" parentId={n.id} />
    </main>
  );
}
