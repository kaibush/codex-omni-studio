import type { OmniMarketplacePackageSummary } from "@codex-omni/plugin-sdk";
import { Play, Sliders, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { defaultLiveAnimation, Illustration, useReducedMotion } from "./SpecimenStage";
import { ThemeStrip } from "./ThemeStrip";
import { ThemeShowcasePlaceholder } from "./ThemeShowcasePlaceholder";
import { CAROUSEL_INTERVAL, useCarousel } from "./useCarousel";

export interface ShowcaseItem<T extends OmniMarketplacePackageSummary> {
  id: string;
  name: string;
  file: string;
  pkg: T;
}

export function ThemeShowcase<T extends OmniMarketplacePackageSummary>({
  items, dark, blocked, compact = false, onPreview, onCustomize
}: {
  items: ShowcaseItem<T>[];
  dark: boolean;
  blocked: boolean;
  compact?: boolean;
  onPreview: (pkg: T) => void;
  onCustomize: (pkg: T) => void;
}) {
  const stage = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(true);
  const [ambient, setAmbient] = useState(defaultLiveAnimation);
  const carousel = useCarousel(items.length, blocked || hovered || focused || !visible, reduced);
  const item = items[carousel.selected];
  const nameParts = item?.name.match(/^((?:iOS|macOS)\s+\d+)\s*·\s*(.+)$/);

  useEffect(() => {
    let inView = true;
    const sync = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(entries => {
      inView = Boolean(entries[0]?.isIntersecting);
      sync();
    }, { threshold: 0.15 });
    if (stage.current) observer.observe(stage.current);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [items.length > 0]);

  if (!item) return <ThemeShowcasePlaceholder />;

  return (
    <section ref={stage} className={`collection${compact ? " collection-compact" : ""}`}
      aria-roledescription="轮播" aria-label="精选主题"
      onPointerEnter={event => { if (event.pointerType === "mouse") setHovered(true); }}
      onPointerLeave={event => { if (event.pointerType === "mouse") setHovered(false); }}
      onFocusCapture={event => setFocused(!(event.target as HTMLElement).closest(".collection-motion"))}
      onBlurCapture={event => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}>
      <div key={item.id} className="collection-scene" aria-hidden="true">
        <Illustration file={item.file} packageRef={item.pkg} dark={dark}
          live={ambient && visible && !blocked && !reduced} />
      </div>
      <div className="collection-meta">
        <span>STUDIO SELECTS</span>
        <button type="button" className="collection-ambient" disabled={reduced}
          aria-label={reduced ? "已启用减少动态效果" : ambient ? "暂停背景动效" : "播放背景动效"}
          aria-pressed={ambient && !reduced} onClick={() => setAmbient(value => !value)}>
          <Sparkles size={13} /><span>背景动效</span>
        </button>
      </div>
      <div key={`copy-${item.id}`} className="collection-copy"
        aria-live={carousel.playing ? "off" : "polite"} aria-atomic="true">
        <div className="series"><span /> {nameParts ? `${nameParts[1]} / 自然光影` : "自然光影，灵感流动"}</div>
        {compact ? <h2 aria-label={item.name}>{nameParts?.[2] ?? item.name}</h2> : <h1 aria-label={item.name}>{nameParts?.[2] ?? item.name}</h1>}
        <p>{item.pkg.description.split("（")[0]}</p>
        <div className="plate-cta-row">
          <button type="button" className="btn-obsidian" onClick={() => onPreview(item.pkg)}><Play size={14} />在线预览</button>
          <button type="button" className="btn-hairline" onClick={() => onCustomize(item.pkg)}><Sliders size={14} />定制主题</button>
        </div>
      </div>
      <div className="collection-position" aria-label={`第 ${carousel.selected + 1} 款，共 ${items.length} 款主题`}>
        <span className="collection-current">{String(carousel.selected + 1).padStart(2, "0")}</span>
        <span className="collection-position-line" />
        <span>{String(items.length).padStart(2, "0")}</span>
        <span className="collection-playback"><i data-running={carousel.running} />{carousel.playing ? "自动轮播" : "手动浏览"}</span>
      </div>
      <ThemeStrip items={items} selected={carousel.selected} onSelect={carousel.select}
        live={carousel.playing} running={carousel.running} cycle={carousel.cycle} interval={CAROUSEL_INTERVAL}
        onToggle={carousel.toggle}
        thumbnail={entry => <Illustration file={entry.file} packageRef={entry.pkg} dark={dark} live={false} />} />
    </section>
  );
}
