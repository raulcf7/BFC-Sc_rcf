import type { Metadata } from "next";
import "./globals.css";
import { Sidebar } from "@/components/layout/Sidebar";

export const metadata: Metadata = {
  title: "Brentford FC Scouting Hub",
  description: "Advanced football scouting and analytics platform",
  icons: {
    icon: "/logos/logo.png",
    shortcut: "/logos/logo.png",
    apple: "/logos/logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body className="antialiased bg-background min-h-screen">
        <div className="fixed top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-brentford-red via-brentford-yellow to-brentford-black z-[100] shadow-sm" />
        <div className="flex">
          <Sidebar />
          <main className="flex-1 w-full transition-all duration-300 min-h-screen overflow-x-hidden">
            <div className="px-6 pb-6 pt-20 lg:px-10 lg:pb-10 w-full">
              {children}
            </div>
          </main>
        </div>
      </body>
    </html>
  );
}
