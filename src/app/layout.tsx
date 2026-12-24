import "@fontsource-variable/anybody/wdth.css";
import "@fontsource/line-seed-jp/400.css";
import "@fontsource/line-seed-jp/700.css";
import "@fontsource/line-seed-jp/800.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Providers } from "@/features/shell/providers";
import { themeScript } from "@/features/shell/theme";
import { BRAND } from "@/lib/brand";

export const metadata: Metadata = {
  title: { default: BRAND.name, template: `%s | ${BRAND.name}` },
  description: BRAND.description,
  applicationName: BRAND.name,
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#dfe3e5" },
    { media: "(prefers-color-scheme: dark)", color: "#1c2124" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // 配色の設定は、描画より前に下のスクリプトが書き込む
    <html lang="ja" suppressHydrationWarning>
      <body>
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: 最初の描画より前に配色を決める固定の1行。外からの値は入らない
          dangerouslySetInnerHTML={{ __html: themeScript }}
        />
        <a
          href="#main"
          className="sr-only z-50 rounded-control bg-ink px-4 py-2 text-ground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          本文へ移動
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
