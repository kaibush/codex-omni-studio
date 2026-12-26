import { describe, expect, it } from "vitest";
import { desktopSize } from "./PreviewViewport";

describe("desktop preview", () => {
  it("keeps a landscape layout in a portrait phone and fits all three columns", () => {
    const { width, height, scale } = desktopSize(380, 502);
    expect(width).toBe(960);
    expect(height).toBe(720);
    expect(width * scale).toBeCloseTo(380);
    expect(height * scale).toBeLessThanOrEqual(502);
  });

  it("fits short landscape screens without cropping the bottom", () => {
    const { width, height, scale } = desktopSize(820, 300);
    expect(width).toBeGreaterThanOrEqual(960);
    expect(width * scale).toBeLessThanOrEqual(820);
    expect(height * scale).toBeCloseTo(300);
  });

  it("uses the full desktop when space permits", () => {
    expect(desktopSize(1196, 640)).toEqual({ width: 1196, height: 640, scale: 1 });
  });
});
