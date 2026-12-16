import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { Text } from "@astryxdesign/core/Text";
import { MessageCircle } from "lucide-react";
import Link from "next/link";
import type { PostView } from "@/lib/board";
import { ago } from "@/lib/format";
import { Photos } from "./Photos";
import { LikeButton, ReportButton } from "./Reactions";

export function PostCard({ p, link = true }: { p: PostView; link?: boolean }) {
  const text = <Text display="block" as="p" size="lg"><span className="pre">{p.body}</span></Text>;
  return (
    <Card>
      <div className="post">
        <div className="row">
          <Text weight="semibold">{p.author}</Text>
          {p.selfReported && <Badge label="직접 적은 이름" />}
          <Text type="supporting" color="secondary">{ago(p.createdAt)}</Text>
          {p.answered && <Badge label="답변 완료" variant="success" />}
        </div>
        {link ? <Link href={`/board/${p.id}`}>{text}</Link> : text}
        <Photos ids={p.photos} />
        <div className="row actions">
          <LikeButton type="post" id={p.id} liked={p.liked} count={p.likeCount} label="동의" />
          <Button variant="ghost" size="sm" href={`/board/${p.id}`} label={`댓글 ${p.commentCount}`} icon={<MessageCircle size="1em" aria-hidden />} />
          {!p.mine && <ReportButton type="post" id={p.id} />}
        </div>
      </div>
    </Card>
  );
}
