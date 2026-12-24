"use client";

import { Broken } from "@/ui/broken";

export default function RootError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return (
    <main id="main" className="grid min-h-dvh place-items-center">
      <Broken error={error} retry={retry} />
    </main>
  );
}
