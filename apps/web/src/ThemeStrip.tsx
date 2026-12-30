import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { useReducedMotion } from "./SpecimenStage";

interface ThemeStripProps<T> {
  items: T[];
  selected: number;
  onSelect: (index: number) => void;
  live: boolean;
  running: boolean;
  cycle: number;
  interval: number;
  onToggle: () => void;
  thumbnail: (item: T) => ReactNode;
}

export function ThemeStrip<T extends { id: string; name: string }>({
  items, selected, onSelect, live, running, cycle, interval, onToggle, thumbnail
}: ThemeStripProps<T>) {
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number } | null>(null);
  const reduced = useReducedMotion();
  const count = items.length;

  useLayoutEffect(() => {
    const rail = track.current;
    if (!rail) return;
    const center = (smooth: boolean) => {
      // Align whole thumbnails even when the phone only fits an even number.
      const slots = Number(getComputedStyle(rail).getPropertyValue("--slots"));
      rail.scrollTo({
        left: (selected - Math.floor(slots / 2)) * rail.clientWidth / slots,
        behavior: smooth && !reduced ? "smooth" : "instant"
      });
    };
    // Show the keyboard focus immediately, even while a large SVG is decoding.
    center(!rail.querySelector(":focus-visible"));
    // Observe only the rail so selection never scrolls the whole page.
    let width = rail.clientWidth;
    const observer = new ResizeObserver(() => {
      if (width !== rail.clientWidth) center(false);
      width = rail.clientWidth;
    });
    observer.observe(rail);
    return () => observer.disconnect();
  }, [selected, count, reduced]);

  useEffect(() => {
    const rail = track.current;
    if (!rail) return;
    // Keep native touch/trackpad momentum. Hand vertical scrolling back at either end.
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
      const remaining = rail.scrollWidth - rail.clientWidth - rail.scrollLeft;
      if (event.deltaY > 0 ? remaining < 1 : rail.scrollLeft < 1) return;
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? rail.clientWidth : 1;
      rail.scrollLeft += event.deltaY * unit;
    };
    rail.addEventListener("wheel", wheel, { passive: false });
    return () => rail.removeEventListener("wheel", wheel);
  }, [count]);

  const step = (direction: number) => (selected + direction + count) % count;
  if (!count) return null;
  return (
    <div className="collection-strip" role="group" aria-label="切换主题">
      {count > 1 && <button type="button" aria-label="上一款主题" onClick={() => onSelect(step(-1))}>
        <ChevronLeft size={17} />
      </button>}
      <div className="collection-track" ref={track} style={{ "--count": count, "--carousel-interval": `${interval}ms` } as CSSProperties}
        onKeyDown={event => {
          const target = { ArrowLeft: step(-1), ArrowRight: step(1), Home: 0, End: count - 1 }[event.key];
          if (target === undefined) return;
          event.preventDefault();
          onSelect(target);
          (event.currentTarget.children[target] as HTMLElement).focus({ preventScroll: true });
        }}
        onPointerDown={event => {
          if (event.pointerType === "mouse" && event.button === 0) {
            drag.current = { x: event.clientX, left: event.currentTarget.scrollLeft };
          }
        }}
        onPointerMove={event => {
          if (!drag.current || !(event.buttons & 1)) return;
          const delta = drag.current.x - event.clientX;
          const rail = event.currentTarget;
          if (!rail.hasPointerCapture(event.pointerId)) {
            if (Math.abs(delta) < 5) return;
            // Capture on the rail after crossing the drag threshold to avoid a thumbnail click.
            rail.setPointerCapture(event.pointerId);
          }
          rail.scrollLeft = drag.current.left + delta;
        }}
        onPointerUp={() => { drag.current = null; }}
        onPointerCancel={() => { drag.current = null; }}
      >
        {items.map((pkg, i) => (
          <button type="button" key={pkg.id} aria-pressed={i === selected}
            tabIndex={i === selected ? 0 : -1} title={pkg.name} aria-label={pkg.name}
            onClick={() => onSelect(i)}>
            <span className="collection-thumb-visual">{thumbnail(pkg)}</span>
            {i === selected && count > 1 && <span className="collection-thumb-progress" aria-hidden="true">
              <span key={`${cycle}:${count}`} data-running={running} />
            </span>}
          </button>
        ))}
      </div>
      {count > 1 && <button type="button" aria-label="下一款主题" onClick={() => onSelect(step(1))}>
        <ChevronRight size={17} />
      </button>}
      {count > 1 && <button type="button" className="collection-motion" disabled={reduced}
        title={reduced ? "已启用减少动态效果" : live ? "暂停轮播" : "播放轮播"}
        aria-label={reduced ? "已启用减少动态效果" : live ? "暂停轮播" : "播放轮播"}
        aria-pressed={live && !reduced} onClick={onToggle}>
        {live && !reduced ? <Pause size={14} /> : <Play size={14} />}
      </button>}
    </div>
  );
}
