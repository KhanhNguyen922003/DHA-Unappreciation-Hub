import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "DHA “Un”appreciation Hub — Không gian chia sẻ ẩn danh",
  description: "Bảng đóng góp ý kiến mang tính xây dựng và gửi gắm Appreciation Cards ẩn danh tuyệt đối dành riêng cho thành viên DHA.",
  
  // Cấu hình Open Graph cho Facebook, Zalo, Slack...
  openGraph: {
    title: "DHA “Un”appreciation Hub — Không gian chia sẻ ẩn danh",
    description: "Nơi gửi gắm Appreciation Cards và đóng góp ý kiến xây dựng quy trình ẩn danh tuyệt đối cho thành viên DHA.",
    url: "https://dha-appreciation-hub.com",
    siteName: "DHA “Un”appreciation Hub",
    images: [
      {
        url: "https://dha-appreciation-hub.com/og-image.jpg",
        width: 630,
        height: 1200,
        alt: "DHA “Un”appreciation Hub Preview Image",
      },
    ],
    locale: "vi_VN",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
