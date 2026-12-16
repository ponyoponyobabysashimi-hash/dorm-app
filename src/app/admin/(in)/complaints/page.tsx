import { Badge } from "@astryxdesign/core/Badge";
import { Card } from "@astryxdesign/core/Card";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { List, ListItem } from "@astryxdesign/core/List";
import { reply } from "@/app/admin/actions";
import { PageHead } from "@/components/Page";
import { Composer, Thread } from "@/components/Thread";
import { adminThread, adminThreads } from "@/lib/complaints";
import { ago } from "@/lib/format";
import { needAdmin } from "@/lib/guard";

export default async function AdminComplaints({ searchParams }: { searchParams: Promise<{ d?: string }> }) {
  const { d } = await searchParams;
  const c = await needAdmin();
  const threads = await adminThreads(c);

  if (d) {
    const t = threads.find((x) => x.deviceId === d);
    const msgs = await adminThread(c, d);
    const who = t ? `${t.roomNo}호 ${t.name}` : "학생";
    return (
      <main className="page">
        <PageHead back={{ href: "/admin/complaints", label: "민원" }} right={<span className="me">{who}</span>} />
        <Thread msgs={msgs} mine={(x) => x.fromAdmin} them={who} />
        <Composer action={reply} hidden={{ deviceId: d }} label="답장 쓰기" />
      </main>
    );
  }

  return (
    <main className="page">
      <PageHead title="1:1 민원" />
      <Card padding={1}>
        {threads.length === 0 ? <EmptyState title="아직 받은 민원이 없어요" /> : (
          <List hasDividers>
            {threads.map((t) => (
              <ListItem
                key={t.deviceId} href={`/admin/complaints?d=${encodeURIComponent(t.deviceId)}`}
                label={`${t.roomNo}호 ${t.name}`}
                description={<span style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ago(t.lastAt)} {t.lastBody}</span>}
                endContent={t.unread > 0 ? <Badge label={`새 ${t.unread}`} variant="error" /> : undefined}
              />
            ))}
          </List>
        )}
      </Card>
    </main>
  );
}
