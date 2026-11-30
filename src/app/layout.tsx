import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = { title: "The Dating Pool | UK calculator", description: "Explore the estimated share of UK adults meeting your requirements, with published data and clear source explanations." };
export const viewport: Viewport = { themeColor: "#f5f3ee" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: 'try { if (localStorage.getItem("dating-pool-theme") === "dark") document.documentElement.dataset.theme = "dark"; } catch {}',
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
