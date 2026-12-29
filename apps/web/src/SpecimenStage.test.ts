import { describe, expect, it } from "vitest";
import { illustrationSrc, packageAssetFile, packageCover } from "./SpecimenStage";

describe("illustration rendering", () => {
  it("prefers packaged covers and only falls back to safe screenshot assets", () => {
    const screenshots = ["https://example.com/fake.svg", "asset://screenshots/workbench.webp"];
    expect(packageCover({ coverAsset: "asset://illustrations/cover.svg", screenshots })).toBe("illustrations/cover.svg");
    expect(packageCover({ coverAsset: "asset://../invalid.svg", screenshots })).toBe("screenshots/workbench.webp");
    expect(packageCover({ screenshots: ["asset://client.js"] })).toBeUndefined();
    expect(packageCover()).toBeUndefined();
  });

  it("loads a distinct resource for each day, night and motion state", () => {
    const file = "illustrations/glacier-route.svg";
    const urls = [false, true].flatMap(dark => [false, true].map(animate =>
      new URL(illustrationSrc(file, dark, animate), "https://studio.test/")
    ));
    expect(urls.map(url => url.hash)).toEqual(["#day", "#live", "#night", "#night-live"]);
    expect(new Set(urls.map(url => url.pathname + url.search)).size).toBe(4);
  });

  it("resolves legacy glacier artwork before selecting the variant", () => {
    expect(illustrationSrc("illustrations/glacier-vista.svg", true, true))
      .toEqual(illustrationSrc("illustrations/glacier-route.svg", true, true));
  });

  it("resolves hot-published package assets for SVG and raster wallpapers safely", () => {
    expect(packageAssetFile("asset://illustrations/rain-vista.svg")).toBe("illustrations/rain-vista.svg");
    expect(packageAssetFile("asset://assets/custom-sky.webp")).toBe("assets/custom-sky.webp");
    expect(packageAssetFile("asset://../etc/passwd.svg")).toBeUndefined();
    expect(packageAssetFile("asset://dist/client.mjs")).toBeUndefined();

    expect(
      illustrationSrc("illustrations/rain-vista.svg", true, false, {
        id: "official.theme.rain-pond",
        version: "1.4.0",
        sha256: "abcdef1234567890"
      })
    ).toBe("./api/registry/packages/official.theme.rain-pond/1.4.0/assets/illustrations/rain-vista.svg?variant=night&h=abcdef12#night");

    expect(
      illustrationSrc("assets/custom-sky.webp", false, true, {
        id: "community.sky-theme",
        version: "1.0.0",
        sha256: "112233445566"
      })
    ).toBe("./api/registry/packages/community.sky-theme/1.0.0/assets/assets/custom-sky.webp?h=11223344");
  });
});
