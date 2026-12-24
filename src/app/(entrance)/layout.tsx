import { GenreTide } from "@/features/entrance/wall";
import { BRAND } from "@/lib/brand";
import { Logo } from "@/ui/icons";

export default function EntranceLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-dvh grid-rows-[36dvh_1fr] lg:grid-cols-[1fr_30rem] lg:grid-rows-1">
      <div className="lg:sticky lg:top-0 lg:h-dvh">
        <GenreTide />
      </div>
      <main
        id="main"
        className="mx-auto flex w-full max-w-md flex-col justify-center px-6 py-10 lg:px-10"
      >
        <Logo />
        <p className="mt-6 font-extrabold text-28">
          {BRAND.tagline.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </p>
        <p className="mt-3 text-13 text-ink-2">
          ドゥームからグラインドまで88ジャンル。クラシックも、生まれたばかりの音も。ただし、すべてメタルです。
        </p>
        <div className="mt-8">{children}</div>
      </main>
    </div>
  );
}
