import type { UserRef } from "@/domain/types";
import { thumbUrl } from "@/lib/api";
import { cn } from "@/lib/cn";

type Props = {
  user: Pick<UserRef, "name" | "image">;
  /** 幅(px)。高さはピックの比率で決まる。 */
  size?: number;
  /** ストーリーの縁取り。まだ見ていなければ濃く、見終わったら薄く */
  ring?: "new" | "seen";
  className?: string;
};

/** ピックの形に切り抜いたアイコン。名前は隣に文字で出るので、画像は飾り扱い。 */
export function Avatar({ user, size = 40, ring, className }: Props) {
  const inset = !ring ? 0 : Math.max(2.5, size * 0.055);
  const face = user.image ? (
    // biome-ignore lint/performance/noImgElement: 保存時に縮小済みの画像を、そのまま配る(ADR 0016)
    <img
      src={thumbUrl(user.image)}
      alt=""
      width={size}
      height={Math.round(size * 1.16)}
      decoding="async"
      className="pick-mask size-full bg-line object-cover"
    />
  ) : (
    <span
      className="pick-mask voice grid size-full place-items-center bg-ink-3 pb-[12%] text-ground"
      style={{ fontSize: size * 0.42, fontWeight: 800 }}
    >
      {[...user.name][0] ?? "?"}
    </span>
  );
  return (
    <span
      aria-hidden="true"
      className={cn("relative inline-block shrink-0", className)}
      style={{ width: size, height: Math.round(size * 1.16) }}
    >
      {!ring ? (
        face
      ) : (
        <>
          <span
            className={cn(
              "pick-mask absolute inset-0",
              ring === "new" ? "bg-ink" : "bg-line",
            )}
          />
          <span
            className="pick-mask absolute bg-ground"
            style={{ inset: inset * 0.8 }}
          />
          <span className="absolute" style={{ inset: inset * 1.7 }}>
            {face}
          </span>
        </>
      )}
    </span>
  );
}

export function AvatarStack({
  users,
  size = 26,
}: {
  users: UserRef[];
  size?: number;
}) {
  return (
    <span aria-hidden="true" className="flex">
      {users.map((user, i) => (
        <span
          key={user.id}
          className="relative inline-block"
          style={{ marginLeft: i === 0 ? 0 : -size * 0.32, zIndex: 9 - i }}
        >
          <span
            className="pick-mask absolute bg-ground"
            style={{ inset: -2 }}
          />
          <Avatar user={user} size={size} className="relative" />
        </span>
      ))}
    </span>
  );
}
