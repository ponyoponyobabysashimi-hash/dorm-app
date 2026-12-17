import { redirect } from "next/navigation";

// 상벌점은 홈의 카드로 옮겼다. 예전 알림·링크가 여기로 오면 홈으로 보낸다
export default function PointsPage() {
  redirect("/");
}
