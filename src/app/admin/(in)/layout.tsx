import { AdminTabs } from "@/components/Tabs";
import { adminThreads } from "@/lib/complaints";
import { needAdmin } from "@/lib/guard";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const c = await needAdmin();
  const unread = (await adminThreads(c)).reduce((n, t) => n + t.unread, 0);
  return (
    <div className="app admin">
      {children}
      <AdminTabs unread={unread} />
    </div>
  );
}
