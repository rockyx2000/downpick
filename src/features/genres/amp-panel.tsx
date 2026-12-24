import { SOUND_AXES, type Sound } from "@/domain/genres";

const START = -135;
const STEP = 27;

/** 0〜10のつまみ1つ。目盛りは時計の7時から5時まで。 */
function Knob({ label, value }: { label: string; value: number }) {
  const spot = (step: number, r: number) => {
    const angle = ((START + step * STEP - 90) * Math.PI) / 180;
    return [50 + Math.cos(angle) * r, 50 + Math.sin(angle) * r].map((n) =>
      n.toFixed(1),
    );
  };
  return (
    <div className="text-center">
      <svg
        viewBox="0 0 100 100"
        role="img"
        aria-label={`${label} 10段階で${value}`}
        className="mx-auto w-full max-w-24"
      >
        {Array.from({ length: 11 }, (_, step) => {
          const [x1, y1] = spot(step, 41);
          const [x2, y2] = spot(step, step === value ? 50 : 47);
          return (
            <line
              // biome-ignore lint/suspicious/noArrayIndexKey: 0〜10の決まった目盛り
              key={step}
              {...{ x1, y1, x2, y2 }}
              stroke={step <= value ? "var(--ink)" : "var(--line-strong)"}
              strokeWidth={step <= value ? 3.2 : 2}
              strokeLinecap="round"
            />
          );
        })}
        <circle cx="50" cy="50" r="33" fill="var(--ink)" />
        <circle
          cx="50"
          cy="50"
          r="25"
          fill="none"
          stroke="var(--ground)"
          strokeWidth="1"
          opacity="0.35"
        />
        <line
          x1="50"
          y1="38"
          x2="50"
          y2="20"
          stroke="var(--ground)"
          strokeWidth="4.5"
          strokeLinecap="round"
          transform={`rotate(${START + value * STEP} 50 50)`}
        />
      </svg>
      <span className="mt-1 block text-13" aria-hidden="true">
        {label}
      </span>
    </div>
  );
}

/** 5つの音の軸を、アンプの前面のつまみとして見せる。 */
export function AmpPanel({ sound }: { sound: Sound }) {
  return (
    <div className="grid max-w-xl grid-cols-5 gap-2 rounded-media bg-surface px-3 py-4 sm:gap-5 sm:px-6">
      {SOUND_AXES.map(({ key, label }) => (
        <Knob key={key} label={label} value={sound[key]} />
      ))}
    </div>
  );
}
