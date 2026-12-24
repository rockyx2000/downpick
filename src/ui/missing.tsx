import { ButtonLink } from "./button";

export function Missing() {
  return (
    <div className="mx-auto max-w-md px-6 py-20 text-center">
      <p
        aria-hidden="true"
        className="voice whitespace-nowrap text-[6rem] sm:text-[8rem]"
        style={{ fontStretch: "150%", fontWeight: 880 }}
      >
        404
      </p>
      <h1 className="mt-6 font-extrabold text-21">
        このページは見つかりません
      </h1>
      <p className="mt-2 text-ink-2">
        削除されたか、見る権限がないか、アドレスが違っています。
      </p>
      <div className="mt-6 flex justify-center gap-2">
        <ButtonLink href="/">ホームへ戻る</ButtonLink>
        <ButtonLink href="/explore" variant="outline">
          探す
        </ButtonLink>
      </div>
    </div>
  );
}
