import { useEffect, useRef } from "react";

/** Calls `onReach` when the returned ref's element scrolls into view. */
export function useInfiniteScroll(onReach: () => void, enabled: boolean) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    const io = new IntersectionObserver((entries) => entries[0]?.isIntersecting && onReach(), { rootMargin: "600px" });
    io.observe(el);
    return () => io.disconnect();
  }, [onReach, enabled]);
  return ref;
}
