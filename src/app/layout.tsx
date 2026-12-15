import type { Metadata, Viewport } from "next";

export const metadata: Metadata = { title: "기숙사", description: "대전외고 기숙사" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#ffffff" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
