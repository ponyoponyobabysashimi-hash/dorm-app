"use client";

import { useState } from "react";
import { Button } from "@astryxdesign/core/Button";

/** 누르면 아래 내용(거절 이유 칸, 지우기 확인)이 펼쳐지는 버튼. 알림창 대신 쓴다 */
export function Reveal({ label, children }: { label: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="reveal">
      <Button size="sm" label={open ? "닫기" : label} variant={open ? "ghost" : "secondary"} aria-expanded={open} onClick={() => setOpen(!open)} />
      {open && <div className="reveal-body">{children}</div>}
    </div>
  );
}
