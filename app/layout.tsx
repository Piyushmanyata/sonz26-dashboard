import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "edge.desk — SONZ26",
  description: "SONIA 3M Z26 intraday scalping playbook · 22-session backtest, live tape integration",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
