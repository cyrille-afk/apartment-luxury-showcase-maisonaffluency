import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import ResidenceCameraSchematic from "./ResidenceCameraSchematic";

afterEach(cleanup);
it("projects the saved room crop and camera coordinates after the source image loads", () => {
  const data = { cropBox: { x: 20, y: 40, width: 60, height: 30 }, cameraPos: { x: 74, y: 55 }, targetPos: { x: 26, y: 55 }, floorplanUrl: "https://example.com/plan.png" };
  const { container } = render(<ResidenceCameraSchematic data={data} roomName="Living Room" />);
  const source = container.querySelector("img");
  if (!source) throw new Error("Source image missing");
  Object.defineProperties(source, { naturalWidth: { value: 2000 }, naturalHeight: { value: 1000 } });
  fireEvent.load(source);
  const svg = screen.getByRole("img", { name: "Living Room camera sightline schematic" });
  expect(svg.getAttribute("viewBox")).toBe("0 0 1200 300");
  expect(svg.querySelector("image")?.getAttribute("x")).toBe("-400");
  expect(svg.querySelector("image")?.getAttribute("y")).toBe("-400");
  expect(svg.querySelector("circle")?.getAttribute("cx")).toBe("1080");
  expect(svg.querySelector("line")?.getAttribute("x2")).toBe("120");
});