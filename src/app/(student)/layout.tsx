import { PushSync } from "@/components/PushSync";
import { StudentShell } from "@/components/Tabs";
import { needStudent } from "@/lib/guard";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  await needStudent();
  return (
    <StudentShell>
      {children}
      <PushSync vapidKey={process.env.VAPID_PUBLIC_KEY || ""} />
    </StudentShell>
  );
}
