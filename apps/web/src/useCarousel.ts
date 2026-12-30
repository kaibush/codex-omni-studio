import { useEffect, useRef, useState } from "react";

export const CAROUSEL_INTERVAL = 5200;

/** Keep the timer and the thumbnail progress in sync, including temporary pauses. */
export function useCarousel(count: number, paused: boolean, reduced: boolean) {
  const [index, setIndex] = useState(0);
  const [cycle, setCycle] = useState(0);
  const [playing, setPlaying] = useState(!reduced);
  const elapsed = useRef(0);
  const selected = count ? index % count : 0;
  const running = playing && !paused && !reduced && count > 1;

  useEffect(() => { elapsed.current = 0; }, [cycle, count]);

  useEffect(() => {
    if (!running) return;
    const started = performance.now();
    const timer = window.setTimeout(() => {
      setIndex(current => (current + 1) % count);
      setCycle(current => current + 1);
    }, Math.max(0, CAROUSEL_INTERVAL - elapsed.current));
    return () => {
      window.clearTimeout(timer);
      elapsed.current = Math.min(CAROUSEL_INTERVAL, elapsed.current + performance.now() - started);
    };
  }, [count, cycle, running]);

  const select = (next: number) => {
    if (!count) return;
    setIndex((next + count) % count);
    setCycle(current => current + 1);
  };

  return { selected, select, cycle, playing: playing && !reduced && count > 1, running, toggle: () => setPlaying(value => !value) };
}
