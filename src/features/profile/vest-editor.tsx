"use client";

import { useMutation } from "@tanstack/react-query";
import { BringToFront, Scissors, SendToBack } from "lucide-react";
import { useRouter } from "next/navigation";
import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";
import type { PatchSource, VestPatch } from "@/domain/types";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { newId } from "@/lib/id";
import { Button, IconButton } from "@/ui/button";
import { toast, toastError } from "@/ui/toast";
import { PATCH_COLORS, PATCH_SHAPES, PatchArt } from "./patch-art";
import { patchPlace, patchTurn, VestFrame } from "./vest";

const LIMIT = 40;
const clamp01 = (n: number) => Math.min(0.97, Math.max(0.03, n));
const round = (n: number) => Math.round(n * 1000) / 1000;

/** パッチを縫う画面。引っぱって動かし、下の道具で形と色を変える。 */
export function VestEditor({
  initial,
  sources,
  onDone,
}: {
  initial: VestPatch[];
  sources: PatchSource[];
  onDone: () => void;
}) {
  const router = useRouter();
  const [patches, setPatches] = useState(initial);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const grab = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const selected = patches.find((p) => p.id === selectedId);

  const edit = (id: string, change: Partial<VestPatch>) =>
    setPatches((all) =>
      all.map((p) => (p.id === id ? { ...p, ...change } : p)),
    );
  const save = useMutation({
    mutationFn: async () =>
      api.me.vest.$put({
        json: {
          patches: patches.map(
            ({ kind, refId, shape, color, x, y, rotation, scale }) => ({
              kind,
              refId,
              shape,
              color,
              x: round(x),
              y: round(y),
              rotation,
              scale,
            }),
          ),
        },
      }),
    onSuccess: () => {
      toast("Gジャンを保存しました。");
      router.refresh();
      onDone();
    },
    onError: toastError,
  });

  const spot = (event: PointerEvent) => {
    const box = board.current?.getBoundingClientRect();
    if (!box) return { x: 0.5, y: 0.5 };
    return {
      x: (event.clientX - box.left) / box.width,
      y: (event.clientY - box.top) / box.height,
    };
  };
  const onPointerDown = (event: PointerEvent, patch: VestPatch) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    (event.currentTarget as HTMLElement).focus({ preventScroll: true });
    const { x, y } = spot(event);
    grab.current = { id: patch.id, dx: patch.x - x, dy: patch.y - y };
    setSelectedId(patch.id);
  };
  const onPointerMove = (event: PointerEvent) => {
    if (!grab.current) return;
    const { id, dx, dy } = grab.current;
    const { x, y } = spot(event);
    edit(id, { x: clamp01(x + dx), y: clamp01(y + dy) });
  };
  const onKeyDown = (event: KeyboardEvent, patch: VestPatch) => {
    const step = event.shiftKey ? 0.05 : 0.01;
    const move: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      remove(patch.id);
    } else if (move[event.key]) {
      event.preventDefault();
      const [dx, dy] = move[event.key];
      edit(patch.id, { x: clamp01(patch.x + dx), y: clamp01(patch.y + dy) });
    }
  };
  const remove = (id: string) => {
    setPatches((all) => all.filter((p) => p.id !== id));
    setSelectedId(null);
  };
  const restack = (id: string, front: boolean) =>
    setPatches((all) => {
      const target = all.filter((p) => p.id === id);
      const rest = all.filter((p) => p.id !== id);
      return front ? [...rest, ...target] : [...target, ...rest];
    });
  const add = ({ href: _, ...source }: PatchSource) => {
    if (patches.length >= LIMIT) {
      toast(`パッチは${LIMIT}枚までです。`);
      return;
    }
    const patch: VestPatch = {
      ...source,
      id: newId(),
      shape: source.kind === "gig" ? "round" : "strip",
      color: patches.length % PATCH_COLORS.length,
      x: 0.5,
      y: 0.5,
      rotation: 0,
      scale: 1,
      z: patches.length,
    };
    setPatches((all) => [...all, patch]);
    setSelectedId(patch.id);
  };

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-8">
      <VestFrame className="touch-none select-none">
        <div ref={board} className="absolute inset-0">
          {patches.map((patch) => (
            <button
              key={patch.id}
              type="button"
              aria-label={`${patch.label}のパッチ。矢印キーで動かし、Deleteで外す`}
              aria-pressed={patch.id === selectedId}
              onPointerDown={(event) => onPointerDown(event, patch)}
              onPointerMove={onPointerMove}
              onPointerUp={() => {
                grab.current = null;
              }}
              onPointerCancel={() => {
                grab.current = null;
              }}
              onFocus={() => setSelectedId(patch.id)}
              onKeyDown={(event) => onKeyDown(event, patch)}
              className={cn(
                "absolute cursor-grab rounded-[1cqw] active:cursor-grabbing",
                patch.id === selectedId &&
                  "outline-2 outline-white outline-dashed outline-offset-4",
              )}
              style={{ ...patchPlace(patch), ...patchTurn(patch) }}
            >
              <PatchArt patch={patch} />
            </button>
          ))}
        </div>
      </VestFrame>

      <div className="mt-6 space-y-6 px-4 sm:px-0 lg:mt-0">
        {selected ? (
          <section aria-label={`${selected.label}のパッチを直す`}>
            <div className="mb-3 flex items-center gap-1">
              <h3 className="min-w-0 flex-1 truncate font-bold text-17">
                {selected.label}
              </h3>
              <IconButton
                icon={BringToFront}
                label="手前に出す"
                onClick={() => restack(selected.id, true)}
              />
              <IconButton
                icon={SendToBack}
                label="奥に下げる"
                onClick={() => restack(selected.id, false)}
              />
              <IconButton
                icon={Scissors}
                label="はずす"
                onClick={() => remove(selected.id)}
              />
            </div>
            <div className="flex flex-wrap gap-1">
              {PATCH_SHAPES.map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={selected.shape === key}
                  onClick={() => edit(selected.id, { shape: key })}
                  className={cn(
                    "h-8 rounded-chip border px-3 text-13",
                    selected.shape === key
                      ? "border-ink bg-ink font-bold text-ground"
                      : "border-line-strong hover:border-ink",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="mt-3 flex gap-2">
              {PATCH_COLORS.map(({ bg, name }, color) => (
                <button
                  key={bg}
                  type="button"
                  aria-label={name}
                  aria-pressed={selected.color === color}
                  onClick={() => edit(selected.id, { color })}
                  className={cn(
                    "pick-mask h-8.5 w-7.5 transition-transform",
                    selected.color === color
                      ? "scale-120"
                      : "opacity-80 hover:opacity-100",
                  )}
                  style={{ background: bg }}
                />
              ))}
            </div>
            <Knob
              label="傾き"
              value={selected.rotation}
              min={-45}
              max={45}
              step={1}
              unit="°"
              onChange={(rotation) => edit(selected.id, { rotation })}
            />
            <Knob
              label="大きさ"
              value={Math.round(selected.scale * 100)}
              min={50}
              max={160}
              step={5}
              unit="%"
              onChange={(percent) =>
                edit(selected.id, { scale: percent / 100 })
              }
            />
          </section>
        ) : (
          <p className="text-13 text-ink-2">
            パッチを引っぱると動きます。押すと、形や色を変えられます。
          </p>
        )}

        <section>
          <h3 className="mb-1 font-bold text-15">縫えるパッチ</h3>
          <p className="mb-3 text-13 text-ink-2">
            フォローしているバンド、好きなジャンル、参戦したライブから作れます。
          </p>
          <ul className="flex max-h-64 flex-wrap content-start gap-1.5 overflow-y-auto">
            {sources.map((source) => (
              <li key={`${source.kind}:${source.refId}`}>
                <button
                  type="button"
                  onClick={() => add(source)}
                  className="h-9 rounded-chip border border-line-strong px-3 text-13 hover:border-ink"
                >
                  {source.label}
                </button>
              </li>
            ))}
          </ul>
        </section>

        <div className="flex gap-2">
          <Button
            className="flex-1"
            busy={save.isPending}
            onClick={() => save.mutate()}
          >
            保存する
          </Button>
          <Button variant="quiet" onClick={onDone}>
            やめる
          </Button>
        </div>
      </div>
    </div>
  );
}

function Knob({
  label,
  value,
  unit,
  onChange,
  ...range
}: {
  label: string;
  value: number;
  unit: string;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="mt-2 flex items-center gap-3 text-13">
      <span className="w-12">{label}</span>
      <input
        type="range"
        value={value}
        onChange={(event) => onChange(Number(event.currentTarget.value))}
        className="fader flex-1"
        {...range}
      />
      <output className="tabular w-11 text-right font-bold">
        {value}
        {unit}
      </output>
    </label>
  );
}
