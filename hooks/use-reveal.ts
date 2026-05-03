"use client";

import { useEffect, useRef, useState } from "react";

interface UseRevealOptions {
  threshold?: number;
  /** Dispara uma única vez e desconecta o observer */
  once?: boolean;
}

/**
 * Retorna uma ref e um booleano `isVisible` que se torna true quando
 * o elemento entra no viewport. Usado para animações de scroll reveal.
 *
 * @example
 * const { ref, isVisible } = useReveal()
 * <section ref={ref} className={isVisible ? "opacity-100" : "opacity-0"}>
 */
export function useReveal<T extends Element = HTMLDivElement>({
  threshold = 0.12,
  once = true,
}: UseRevealOptions = {}) {
  const ref = useRef<T>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          if (once) observer.disconnect();
        } else if (!once) {
          setIsVisible(false);
        }
      },
      { threshold }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold, once]);

  return { ref, isVisible };
}
