import { describe, expect, it } from "vitest";
import { illustrationSrc } from "./SpecimenStage";

describe("illustration rendering", () => {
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
});
