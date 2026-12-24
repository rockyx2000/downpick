import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 画面の隅に出る開発用のしるし。スマホ幅だと下のタブに重なる
  devIndicators: false,
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
