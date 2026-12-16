export function gallerySwipeDirection(dx: number, dy: number): -1 | 1 | null {
  return Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.25 ? (dx < 0 ? 1 : -1) : null;
}

export function roomPhotoIndex(index: number, direction: number, count: number): number {
  return count > 0 ? ((index + direction) % count + count) % count : 0;
}