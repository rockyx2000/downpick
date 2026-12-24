import type { MediaView } from "@/domain/types";
import { mediaUrl, thumbUrl } from "@/lib/api";
import { cn } from "@/lib/cn";
import { placeholder } from "@/lib/thumbhash";

/** サムネイルは短い辺が 640px。横長なら幅はそれより大きい。(ADR 0016) */
const thumbWidth = ({ width, height }: MediaView): number => {
  if (!width || !height) return 640;
  return Math.min(width, Math.round(640 * Math.max(1, width / height)));
};

export function Photo({
  media,
  sizes,
  eager = false,
  className,
  alt = media.alt,
}: {
  media: MediaView;
  sizes: string;
  eager?: boolean;
  className?: string;
  alt?: string;
}) {
  return (
    // biome-ignore lint/performance/noImgElement: 保存時に2サイズへ縮小済みなので、next/image の変換を重ねない(ADR 0016)
    <img
      src={mediaUrl(media.id)}
      srcSet={`${thumbUrl(media.id)} ${thumbWidth(media)}w, ${mediaUrl(media.id)} ${media.width ?? 2048}w`}
      sizes={sizes}
      alt={alt}
      width={media.width ?? undefined}
      height={media.height ?? undefined}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : "auto"}
      decoding="async"
      draggable={false}
      className={cn("block size-full object-cover", className)}
      style={{ background: placeholder(media.thumbhash) }}
    />
  );
}
