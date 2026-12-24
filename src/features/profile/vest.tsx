import type { ReactNode } from "react";
import type { VestPatch } from "@/domain/types";
import { cn } from "@/lib/cn";
import { PatchArt } from "./patch-art";

const THREAD = "#c79a4b";

/** Gジャンの背中。袖を落とした形、ヨーク、縦の縫い目、裾のベルト。 */
function Denim() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 400 452"
      className="absolute inset-0 size-full"
    >
      <defs>
        <pattern
          id="twill"
          width="5"
          height="5"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(28)"
        >
          <rect width="5" height="5" fill="#2f4058" />
          <path d="M0 1.2H5M0 3.8H5" stroke="#3b4f6b" strokeWidth="0.9" />
        </pattern>
        <linearGradient id="fold" x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.38" />
          <stop offset="0.16" stopColor="#000" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.07" />
          <stop offset="0.84" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.38" />
        </linearGradient>
      </defs>
      <path
        id="body"
        d="M142 18C160 34 240 34 258 18L336 44C347 49 352 58 351 70C346 122 352 158 372 186L366 420C366 432 358 440 346 440H54C42 440 34 432 34 420L28 186C48 158 54 122 49 70C48 58 53 49 64 44Z"
        fill="url(#twill)"
      />
      <path
        d="M142 18C160 34 240 34 258 18L336 44C347 49 352 58 351 70C346 122 352 158 372 186L366 420C366 432 358 440 346 440H54C42 440 34 432 34 420L28 186C48 158 54 122 49 70C48 58 53 49 64 44Z"
        fill="url(#fold)"
      />
      {/* 切りっぱなしの袖ぐり */}
      <g stroke="#8fa3bd" strokeWidth="1.1" strokeLinecap="round">
        {Array.from({ length: 26 }, (_, i) => {
          const t = i / 25;
          const y = 62 + t * 120;
          const bulge = Math.sin(t * Math.PI * 0.9) * 5;
          const left = 49 + (t < 0.45 ? bulge * 0.5 : -(t - 0.45) * 38 + 2);
          const length = 5 + ((i * 7) % 6);
          return (
            <path
              key={y}
              d={`M${left} ${y}l${-length} ${((i * 5) % 7) - 3}M${400 - left} ${y}l${length} ${((i * 3) % 7) - 3}`}
            />
          );
        })}
      </g>
      <g
        fill="none"
        stroke={THREAD}
        strokeWidth="1.3"
        strokeDasharray="5 3.2"
        opacity="0.85"
      >
        <path d="M52 112C140 126 260 126 348 112M52 117C140 131 260 131 348 117" />
        <path d="M118 124L128 404M122.500 124L132.500 404M282 124L272 404M277.500 124L267.500 404" />
        <path d="M34 404H366M35 410H365M42 433H358" />
        <path d="M66 52C62 110 66 160 44 194M334 52C338 110 334 160 356 194" />
      </g>
      {/* 襟 */}
      <path
        d="M128 12C150 2 250 2 272 12L262 40C240 52 160 52 138 40Z"
        fill="#34475f"
        stroke="#1e2a3a"
        strokeWidth="1.5"
      />
      <path
        d="M136 16C158 8 242 8 264 16L256 36C236 46 164 46 144 36Z"
        fill="none"
        stroke={THREAD}
        strokeWidth="1.2"
        strokeDasharray="5 3.2"
        opacity="0.85"
      />
    </svg>
  );
}

export function VestFrame({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "@container relative mx-auto aspect-400/452 w-full max-w-[34rem]",
        className,
      )}
    >
      <Denim />
      {children}
    </div>
  );
}

export const patchPlace = (patch: Pick<VestPatch, "x" | "y">) => ({
  left: `${patch.x * 100}%`,
  top: `${patch.y * 100}%`,
});

export const patchTurn = (patch: Pick<VestPatch, "rotation" | "scale">) => ({
  transform: `translate(-50%, -50%) rotate(${patch.rotation}deg) scale(${patch.scale})`,
});

/** 見るだけのGジャン。 */
export function Vest({ patches }: { patches: VestPatch[] }) {
  return (
    <VestFrame>
      <ul>
        {patches.map((patch) => (
          <li
            key={patch.id}
            aria-label={patch.label}
            className="absolute"
            style={{ ...patchPlace(patch), ...patchTurn(patch) }}
          >
            <PatchArt patch={patch} />
          </li>
        ))}
      </ul>
    </VestFrame>
  );
}
