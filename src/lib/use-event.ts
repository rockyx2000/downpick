"use client";

import { useEffect, useRef } from "react";

/** 画面から外れたとき(別の画面へ移って隠れたときも含む)に一度だけ呼ぶ。 */
export function useOnHide(onHide: () => void): void {
  const latest = useRef(onHide);
  useEffect(() => {
    latest.current = onHide;
  });
  useEffect(() => () => latest.current(), []);
}
