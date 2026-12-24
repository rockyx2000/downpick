"use client";

import { Broken } from "@/ui/broken";

export default function AppError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  return <Broken error={error} retry={retry} />;
}
