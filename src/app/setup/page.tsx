import { redirect } from "next/navigation";
import { needDevice } from "@/lib/guard";
import { SetupFlow } from "./SetupFlow";

export default async function SetupPage() {
  const { me } = await needDevice();
  if (me) redirect("/");
  return <SetupFlow vapidKey={process.env.VAPID_PUBLIC_KEY || ""} />;
}
