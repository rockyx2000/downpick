import type { ReactNode } from "react";

/** 何もないとき。次に何ができるかを必ず添える。 */
export function Empty({
  title,
  children,
  action,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-sm px-6 py-16 text-center">
      <p className="font-bold text-17">{title}</p>
      {children && <p className="mt-2 text-13 text-ink-2">{children}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}
