"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./Icon";

const TABS = [
  { href: "/", label: "공지", icon: "notice", match: (p: string) => p === "/" || p.startsWith("/n/") },
  { href: "/rooms/info", label: "예약", icon: "seat", match: (p: string) => p.startsWith("/rooms") },
  { href: "/out", label: "외출", icon: "door", match: (p: string) => p.startsWith("/out") },
  { href: "/board", label: "청원", icon: "board", match: (p: string) => p.startsWith("/board") },
  { href: "/me", label: "민원", icon: "mail", match: (p: string) => p.startsWith("/me") },
];

export function Tabs() {
  const path = usePathname();
  return (
    <nav className="tabs" aria-label="주요 메뉴">
      <div>
        {TABS.map((t) => {
          const on = t.match(path);
          return (
            <Link key={t.href} href={t.href} aria-current={on ? "page" : undefined}>
              <Icon name={t.icon} size={24} filled={false} />
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
