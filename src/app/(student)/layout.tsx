import { PushSync } from "@/components/PushSync";
import { Tabs } from "@/components/Tabs";
import { needStudent } from "@/lib/guard";

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  await needStudent();
  return (
    <div className="app">
      {children}
      <Tabs />
      <PushSync vapidKey={process.env.VAPID_PUBLIC_KEY || ""} />
    </div>
  );
}
