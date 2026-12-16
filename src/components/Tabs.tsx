"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AppShell } from "@astryxdesign/core/AppShell";
import { Badge } from "@astryxdesign/core/Badge";
import { SideNav, SideNavHeading, SideNavItem } from "@astryxdesign/core/SideNav";
import { APP } from "@/config";
import { Armchair, ClipboardCheck, DoorOpen, House, Mail, Megaphone, MessagesSquare, Scale, Settings } from "lucide-react";


type Tab = { href: string; label: string; icon: React.ElementType; match: (p: string) => boolean; count?: number };

const STUDENT: Tab[] = [
  { href: "/", label: "공지", icon: Megaphone, match: (p) => p === "/" || p.startsWith("/n/") },
  { href: "/rooms/info", label: "예약", icon: Armchair, match: (p) => p.startsWith("/rooms") },
  { href: "/out", label: "외출", icon: DoorOpen, match: (p) => p.startsWith("/out") },
  { href: "/board", label: "청원", icon: MessagesSquare, match: (p) => p.startsWith("/board") },
  { href: "/points", label: "상벌점", icon: Scale, match: (p) => p.startsWith("/points") },
  { href: "/me", label: "민원", icon: Mail, match: (p) => p.startsWith("/me") },
];

const ADMIN: Tab[] = [
  { href: "/admin", label: "오늘", icon: House, match: (p) => p === "/admin" },
  { href: "/admin/rollcall", label: "점호", icon: ClipboardCheck, match: (p) => p.startsWith("/admin/rollcall") },
  { href: "/admin/points", label: "상벌점", icon: Scale, match: (p) => p.startsWith("/admin/points") },

  { href: "/admin/board", label: "게시판", icon: MessagesSquare, match: (p) => p.startsWith("/admin/board") },
  { href: "/admin/complaints", label: "민원", icon: Mail, match: (p) => p.startsWith("/admin/complaints") },
  { href: "/admin/notices", label: "공지", icon: Megaphone, match: (p) => p.startsWith("/admin/notices") },
  { href: "/admin/settings", label: "설정", icon: Settings, match: (p) => p.startsWith("/admin/settings") },
];

function Shell({ tabs, heading, sub, children }: { tabs: Tab[]; heading: string; sub: string; children: React.ReactNode }) {
  const path = usePathname();
  const side = (
    <div className="side-only">
      <SideNav header={<SideNavHeading heading={heading} subheading={sub} />}>
        {tabs.map((t) => (
          <SideNavItem
            key={t.href} label={t.label} href={t.href} isSelected={t.match(path)}
            icon={<t.icon size="1em" aria-hidden />}
            endContent={t.count ? <Badge label={String(t.count)} variant="error" /> : undefined}
          />
        ))}
      </SideNav>
    </div>
  );
  return (
    <AppShell sideNav={side} mobileNav={false} height="auto" variant="wash" contentPadding={0}>
      {children}
      <nav className="bottom-tabs" aria-label="주요 메뉴">
        {tabs.map((t) => (
          <Link key={t.href} href={t.href} aria-current={t.match(path) ? "page" : undefined}>
            <t.icon size={22} strokeWidth={1.75} aria-hidden />
            {t.label}
            {t.count ? <span className="badge">{t.count}</span> : null}
          </Link>
        ))}
      </nav>
    </AppShell>
  );
}

export function StudentShell({ children }: { children: React.ReactNode }) {
  return <Shell tabs={STUDENT} heading={APP.name} sub={APP.school}>{children}</Shell>;
}

export function AdminShell({ unread, children }: { unread: number; children: React.ReactNode }) {
  const tabs = ADMIN.map((t) => (t.href === "/admin/complaints" ? { ...t, count: unread } : t));
  return <Shell tabs={tabs} heading={`${APP.name} 관리`} sub="사감선생님">{children}</Shell>;
}
