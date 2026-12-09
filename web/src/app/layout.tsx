import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/inter-tight";
import "./globals.css";
import { Footer, Header } from "@/components/layout/header";

export const viewport: Viewport = {
  themeColor: "#07121C",
  colorScheme: "light",
};

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3002"),
  title: "Vé Mỹ Đình — Vé chính thức cho sự kiện tại Mỹ Đình",
  description:
    "Đặt vé chính thức cho các sự kiện tại sân vận động Quốc gia Mỹ Đình. Chọn chỗ trực quan, nhận vé điện tử.",
  openGraph: {
    title: "Vé Mỹ Đình — Vé chính thức cho sự kiện tại Mỹ Đình",
    description:
      "Âm nhạc, thể thao và những đêm diễn tại sân vận động Quốc gia Mỹ Đình.",
    images: ["/images/my-dinh-hero.jpg"],
    locale: "vi_VN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Vé Mỹ Đình — Vé chính thức cho sự kiện tại Mỹ Đình",
    images: ["/images/my-dinh-hero.jpg"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi" data-scroll-behavior="smooth">
      <body className="min-h-screen bg-parchment">
        <a
          href="#noi-dung"
          className="focus-ring sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:text-action"
        >
          Bỏ qua điều hướng
        </a>
        <Header />
        <main id="noi-dung">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
