"use client";

import { useEffect, useState } from "react";

/** 打つのをやめてから ms ミリ秒たった値。 */
export function useDebounced<T>(value: T, ms = 220): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}
