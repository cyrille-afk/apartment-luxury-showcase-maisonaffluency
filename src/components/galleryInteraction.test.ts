import { describe, expect, it } from "vitest";
import { gallerySwipeDirection, roomPhotoIndex } from "./galleryInteraction";

describe("room photo swiping", () => {
  it("moves forward on left swipes and backward on right swipes", () => {
    expect(gallerySwipeDirection(-100, 5)).toBe(1);
    expect(gallerySwipeDirection(100, 5)).toBe(-1);
  });
  it("leaves vertical scrolling and taps alone", () => {
    expect(gallerySwipeDirection(10, 100)).toBeNull();
    expect(gallerySwipeDirection(5, 5)).toBeNull();
  });
  it("keeps navigation within all four views of the selected room", () => {
    expect([0, 1, 2, 3].map(i => roomPhotoIndex(i, 1, 4))).toEqual([1, 2, 3, 0]);
    expect([0, 1, 2, 3].map(i => roomPhotoIndex(i, -1, 4))).toEqual([3, 0, 1, 2]);
  });
});