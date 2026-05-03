"use client";

import { useEffect, useState } from "react";

const MOBILE_BREAKPOINT = 768; // md

/**
 * Retorna `true` quando a viewport está abaixo do breakpoint mobile (768px).
 * Usa ResizeObserver para ser eficiente e evitar layout thrashing.
 */
export function useMobile(): boolean {
  const [isMobile, setIsMobile] = useState<boolean>(false);

  useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
    const onChange = () => setIsMobile(mql.matches);

    setIsMobile(mql.matches);
    mql.addEventListener("change", onChange);

    return () => mql.removeEventListener("change", onChange);
  }, []);

  return isMobile;
}
