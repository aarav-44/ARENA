import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ARENA | Sports Tournament",
  description: "Your official sports tournament hub for news, events, teams, matches and medals.",
  manifest: "/manifest.webmanifest",
  applicationName: "ARENA",
  themeColor: "#172c61",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "ARENA",
  },
  icons: {
    icon: "/icon-192.png",
    apple: "/icon-192.png",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
