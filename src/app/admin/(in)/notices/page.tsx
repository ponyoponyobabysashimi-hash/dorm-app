import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Card } from "@astryxdesign/core/Card";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { List, ListItem } from "@astryxdesign/core/List";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";
import { removeNotice, saveNotice } from "@/app/admin/actions";
import { Note, PageHead, Section } from "@/components/Page";
import { PhotoPicker } from "@/components/PhotoPicker";
import { Reveal } from "@/components/Reveal";
import { Area, Check, Field, Submit } from "@/components/ui";
import { listNotices } from "@/lib/board";
import { ago } from "@/lib/format";
import { needAdmin } from "@/lib/guard";

const MSG: Record<string, { ok: boolean; text: string }> = {
  saved: { ok: true, text: "저장했어요. 새 공지는 학생들에게 알림이 가요." },
  deleted: { ok: true, text: "공지를 지웠어요." },
  invalid: { ok: false, text: "제목(100자까지)과 내용을 써 주세요." },
  photo: { ok: false, text: "사진을 올리지 못했어요. 4장까지, 한 장에 1.5MB까지예요." },
};

export default async function AdminNotices({ searchParams }: { searchParams: Promise<{ m?: string; e?: string }> }) {
  const { m, e } = await searchParams;
  const c = await needAdmin();
  const notices = await listNotices(c, "admin");
  const edit = e ? notices.find((n) => n.id === e) : undefined;

  return (
    <main className="page wide">
      <PageHead title="공지" />
      <Note msg={m ? MSG[m] : undefined} />
      <div className="cols">
        <Card>
          <form action={saveNotice} key={edit?.id ?? "new"}>
            {edit && <input type="hidden" name="id" value={edit.id} />}
            {edit && <input type="hidden" name="keepPhotos" value={edit.photos.join(",")} />}
            <VStack gap={4}>
              <Heading level={2}>{edit ? "공지 고치기" : "새 공지"}</Heading>
              <Field label="제목" name="title" maxLength={100} required value={edit?.title} />
              <Area label="내용" name="body" maxLength={5000} required rows={8} value={edit?.body} />
              <PhotoPicker />
              {edit && edit.photos.length > 0 && <Text type="supporting" color="secondary">새 사진을 고르지 않으면 원래 사진 {edit.photos.length}장을 그대로 둬요.</Text>}
              <Check label="맨 위에 고정" name="pinned" checked={edit?.pinned} />
              <Submit label={edit ? "고친 내용 저장" : "올리기 (학생 전체 알림)"} size="lg" full />
              {edit && <Button href="/admin/notices" variant="ghost" width="100%" label="새 공지 쓰기로" />}
            </VStack>
          </form>
        </Card>

        <Section title={`올린 공지 ${notices.length}`}>
          <Card padding={1}>
            {notices.length === 0 ? <EmptyState isCompact title="아직 공지가 없어요" /> : (
              <List hasDividers>
                {notices.map((n) => (
                  <ListItem
                    key={n.id} align="start"
                    startContent={n.pinned ? <Badge label="고정" variant="warning" /> : undefined}
                    label={n.title}
                    description={`${ago(n.createdAt)}, 좋아요 ${n.likeCount}, 댓글 ${n.commentCount}`}
                    endContent={
                      <div className="row" style={{ alignItems: "flex-start", flexWrap: "nowrap" }}>
                        <Button size="sm" variant="ghost" href={`/admin/notices?e=${n.id}`} label="고치기" />
                        <Reveal label="지우기">
                          <form action={removeNotice} className="row">
                            <input type="hidden" name="id" value={n.id} />
                            <Text type="supporting" color="secondary">댓글까지 함께 지워져요.</Text>
                            <Submit label="지우기" variant="destructive" size="sm" />
                          </form>
                        </Reveal>
                      </div>
                    }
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
