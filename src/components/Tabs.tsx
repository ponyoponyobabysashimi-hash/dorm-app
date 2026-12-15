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

const ADMIN_TABS = [
  { href: "/admin", label: "오늘", icon: "notice", match: (p: string) => p === "/admin" },
  { href: "/admin/board", label: "게시판", icon: "board", match: (p: string) => p.startsWith("/admin/board") },
  { href: "/admin/complaints", label: "민원", icon: "mail", match: (p: string) => p.startsWith("/admin/complaints") },
  { href: "/admin/notices", label: "공지", icon: "pin", match: (p: string) => p.startsWith("/admin/notices") },
  { href: "/admin/settings", label: "설정", icon: "seat", match: (p: string) => p.startsWith("/admin/settings") },
];

export function AdminTabs({ unread }: { unread: number }) {
  const path = usePathname();
  return (
    <nav className="tabs" aria-label="사감 메뉴">
      <div>
        {ADMIN_TABS.map((t) => (
          <Link key={t.href} href={t.href} aria-current={t.match(path) ? "page" : undefined}>
            <Icon name={t.icon} size={24} />
            {t.label}{t.href === "/admin/complaints" && unread > 0 ? ` ${unread}` : ""}
          </Link>
        ))}
      </div>
    </nav>
  );
}
