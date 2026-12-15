// 직접 그린 선 아이콘. 24 격자, 1.75 굵기.
const P: Record<string, React.ReactNode> = {
  notice: <><path d="M4 10v4a1 1 0 0 0 1 1h2l5 4V5L7 9H5a1 1 0 0 0-1 1Z" /><path d="M16 9a4 4 0 0 1 0 6" /></>,
  seat: <><path d="M6 11V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v5" /><path d="M4 11h16v4H4z" /><path d="M6 15v5M18 15v5" /></>,
  door: <><path d="M6 20V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v15" /><path d="M4 20h16" /><path d="M14 12h.01" /></>,
  board: <><path d="M5 5h14v10H9l-4 4V5Z" /><path d="M9 9h6M9 12h4" /></>,
  mail: <><rect x="4" y="6" width="16" height="12" rx="2" /><path d="m4 8 8 5 8-5" /></>,
  heart: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" />,
  comment: <path d="M5 6h14v9H10l-5 4V6Z" />,
  flag: <><path d="M6 21V4" /><path d="M6 4h11l-2 4 2 4H6" /></>,
  pin: <><path d="M9 4h6l-1 5 3 3H7l3-3-1-5Z" /><path d="M12 12v8" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  back: <path d="M15 5l-7 7 7 7" />,
  camera: <><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  share: <><path d="M12 4v11" /><path d="m8 8 4-4 4 4" /><path d="M6 12v7h12v-7" /></>,
  bell: <><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15Z" /><path d="M10 20a2 2 0 0 0 4 0" /></>,
  send: <path d="M4 12 20 5l-6 15-3-6-7-2Z" />,
};

export function Icon({ name, size = 22, filled = false }: { name: keyof typeof P | string; size?: number; filled?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor"
      strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {P[name]}
    </svg>
  );
}
