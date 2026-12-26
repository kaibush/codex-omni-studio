import { useLayoutEffect, useRef, type ReactNode } from "react";

// Lay out the desktop at its own resolution before fitting it to the available space.
// Limit the portrait letterbox to a 4:3 desktop, even on tall phones.
export function desktopSize(width: number, height: number) {
  const scale = Math.min(1, width / 960, height / 540);
  if (scale === 1) return { width, height, scale };
  return {
    width: Math.min(width / scale, 1080),
    height: Math.min(height / scale, 720),
    scale
  };
}

export function PreviewViewport({ device, className, children }: {
  device: "mobile" | "desktop";
  className: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const well = ref.current;
    if (!well || device !== "desktop") return;
    const fit = (width: number, height: number) => {
      if (!width || !height) return; // Hidden editor tab
      const size = desktopSize(width, height);
      well.style.setProperty("--desktop-width", size.width + "px");
      well.style.setProperty("--desktop-height", size.height + "px");
      well.style.setProperty("--desktop-scale", String(size.scale));
    };
    fit(well.clientWidth, well.clientHeight);
    const observer = new ResizeObserver(([entry]) => {
      if (entry) fit(entry.contentRect.width, entry.contentRect.height);
    });
    observer.observe(well);
    return () => observer.disconnect();
  }, [device]);

  return <div ref={ref} className={`preview-viewport ${className} is-${device}-well`}>{children}</div>;
}
