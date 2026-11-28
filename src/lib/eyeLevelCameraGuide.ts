import type { EyeLevelCamera } from "../../supabase/functions/_shared/eyeLevelCamera";

export function cameraGuideGeometry(camera: EyeLevelCamera, width: number, height: number) {
  const position = { x: camera.position.x * width / 100, y: camera.position.y * height / 100 };
  const target = { x: camera.target.x * width / 100, y: camera.target.y * height / 100 };
  const angle = Math.atan2(target.y - position.y, target.x - position.x);
  const size = Math.max(16, Math.min(width, height) * 0.036);
  const headLen = size * 1.45;
  const mid = { x: (position.x + target.x) / 2, y: (position.y + target.y) / 2 };
  const nx = -Math.sin(angle);
  const ny = Math.cos(angle);
  const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
  const padX = Math.min(width * 0.14, Math.max(54, size * 3.4));
  const padY = Math.min(height * 0.12, Math.max(18, size * 1.1));
  const cameraBadge = {
    x: clamp(position.x - Math.cos(angle) * size * 1.45, padX, width - padX),
    y: clamp(position.y - Math.sin(angle) * size * 1.45 - (Math.abs(Math.sin(angle)) < 0.45 ? size * 1.25 : 0), padY, height - padY),
  };
  const dirOffset = size * 1.55;
  const directionBadge = {
    x: clamp(mid.x + nx * dirOffset, padX, width - padX),
    y: clamp(mid.y + ny * dirOffset, padY, height - padY),
  };
  return {
    position,
    target,
    angle,
    size,
    left: { x: target.x - headLen * Math.cos(angle - Math.PI / 6), y: target.y - headLen * Math.sin(angle - Math.PI / 6) },
    right: { x: target.x - headLen * Math.cos(angle + Math.PI / 6), y: target.y - headLen * Math.sin(angle + Math.PI / 6) },
    cameraBadge,
    directionBadge,
  };
}

function drawBadge(ctx: CanvasRenderingContext2D, text: string, center: { x: number; y: number }, fontSize: number, fill: string, textFill: string, haloFill: string) {
  ctx.save();
  ctx.font = `700 ${fontSize}px ui-sans-serif, system-ui, -apple-system, sans-serif`;
  const padX = Math.max(8, fontSize * 0.55);
  const padY = Math.max(4, fontSize * 0.32);
  const textWidth = ctx.measureText(text).width;
  const boxW = textWidth + padX * 2;
  const boxH = fontSize + padY * 2;
  const x = center.x - boxW / 2;
  const y = center.y - boxH / 2;
  const r = Math.min(6, boxH / 2);
  ctx.beginPath();
  ctx.roundRect(x, y, boxW, boxH, r);
  ctx.lineWidth = Math.max(4, fontSize * 0.28);
  ctx.strokeStyle = haloFill;
  ctx.stroke();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.fillStyle = textFill;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, center.x, center.y + 0.5);
  ctx.restore();
}

export function drawCameraGuide(ctx: CanvasRenderingContext2D, camera: EyeLevelCamera, width: number, height: number) {
  const { position, target, size, left, right, cameraBadge, directionBadge } = cameraGuideGeometry(camera, width, height);
  const theme = getComputedStyle(document.documentElement);
  ctx.save();
  const color = (name: string, fallback: string) => {
    const value = theme.getPropertyValue(name).trim();
    if (!value) return fallback;
    return CSS.supports("color", value) ? value : `hsl(${value})`;
  };
  const arrowColor = color("--destructive", "#dc2626");
  const cameraColor = color("--foreground", "#111827");
  const haloColor = color("--background", "#ffffff");
  const fontSize = Math.max(12, Math.round(Math.min(width, height) * 0.024));

  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  // High-contrast outer white halo + bold arrow shaft
  const angle = Math.atan2(target.y - position.y, target.x - position.x);
  const shaftDist = Math.hypot(target.x - position.x, target.y - position.y);
  const trim = Math.min(shaftDist * 0.45, size * 0.95);
  const shaftEnd = { x: target.x - Math.cos(angle) * trim, y: target.y - Math.sin(angle) * trim };
  ctx.beginPath(); ctx.moveTo(position.x, position.y); ctx.lineTo(shaftEnd.x, shaftEnd.y);
  ctx.strokeStyle = haloColor; ctx.lineWidth = Math.max(9, size * 0.48); ctx.stroke();
  ctx.strokeStyle = arrowColor; ctx.lineWidth = Math.max(5, size * 0.28); ctx.stroke();

  // Bold arrowhead with white halo
  ctx.beginPath(); ctx.moveTo(target.x, target.y); ctx.lineTo(left.x, left.y); ctx.lineTo(right.x, right.y); ctx.closePath();
  ctx.strokeStyle = haloColor; ctx.lineWidth = Math.max(4, size * 0.2); ctx.stroke();
  ctx.fillStyle = arrowColor; ctx.fill();

  // High-contrast CAMERA marker dot
  const dotRadius = Math.max(8, size * 0.52);
  ctx.beginPath(); ctx.arc(position.x, position.y, dotRadius, 0, Math.PI * 2);
  ctx.strokeStyle = haloColor; ctx.lineWidth = Math.max(5, size * 0.26); ctx.stroke();
  ctx.fillStyle = cameraColor; ctx.fill();
  ctx.beginPath(); ctx.arc(position.x, position.y, Math.max(3, dotRadius * 0.34), 0, Math.PI * 2);
  ctx.fillStyle = haloColor; ctx.fill();

  // High-contrast labeled badges
  drawBadge(ctx, "CAMERA", cameraBadge, fontSize, cameraColor, haloColor, haloColor);
  drawBadge(ctx, "VIEW DIRECTION", directionBadge, fontSize, arrowColor, haloColor, haloColor);
  ctx.restore();
}