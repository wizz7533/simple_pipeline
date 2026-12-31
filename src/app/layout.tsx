import type { Metadata } from "next";
import { Figtree } from "next/font/google";
import { THEME_SCRIPT } from "@/components/theme";
import "./globals.css";
import { InlineScript } from "./inline-script";
import { NoticeProvider } from "./notice-provider";

const figtree = Figtree({ variable: "--font-figtree", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "simple_pipeline",
  description: "Mini CRM de prospection",
};

export default function RootLayout({ children, panel }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      className={`${figtree.variable} h-full antialiased`}
      // Le script ajoute la classe du thème avant React.
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col md:flex-row">
        <InlineScript html={THEME_SCRIPT} />
        <NoticeProvider>
          {children}
          {panel}
        </NoticeProvider>
      </body>
    </html>
  );
}
