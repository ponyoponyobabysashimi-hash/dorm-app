"use client";

import { useFormStatus } from "react-dom";

export function SubmitButton({ children, small, block, kind }: { children: React.ReactNode; small?: boolean; block?: boolean; kind?: "ghost" | "danger" }) {
  const { pending } = useFormStatus();
  const cls = ["btn", small && "small", block && "block", kind].filter(Boolean).join(" ");
  return <button className={cls} disabled={pending}>{pending ? "보내는 중…" : children}</button>;
}
