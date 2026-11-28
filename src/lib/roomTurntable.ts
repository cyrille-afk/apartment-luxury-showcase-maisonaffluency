export { ROOM_MASTER_VIEWS, moveRoomRig, requireRoomTurntable, findSideAngle } from "../../supabase/functions/_shared/roomTurntable";
export { MAX_ANGLE_ATTEMPTS, type AngleViolation, type AngleCheckResult } from "../../supabase/functions/_shared/roomAngleChecks";
import { resignPrivateTradeUrl, uploadPrivateTradeAsset } from "./privateTradeUpload";
import { ROOM_MASTER_VIEWS } from "../../supabase/functions/_shared/roomTurntable";

export async function roomCropDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve,reject) => { const reader = new FileReader();reader.onload = () => typeof reader.result === "string" ? resolve(reader.result) : reject(new Error("Room crop could not be prepared."));reader.onerror = () => reject(new Error("Room crop could not be prepared."));reader.readAsDataURL(blob); });
}

export interface VerifiedSideAngleInput {
  label: string;
  url: string | null;
  passed: boolean;
}

export async function publishableRoomAngles(sideAngles: VerifiedSideAngleInput[], masterUrl: string): Promise<{ label: string; url: string }[]> {
  const expected = ROOM_MASTER_VIEWS.slice(1);
  if (sideAngles.length !== expected.length || sideAngles.some((angle, i) => angle.label !== expected[i]?.label || !angle.passed || !angle.url)) {
    throw new Error("Every room angle must pass automated checks before publishing.");
  }
  const batch = crypto.randomUUID();
  const uploaded = await Promise.all(sideAngles.map(async (angle, i) => {
    const response = await fetch(await resignPrivateTradeUrl(angle.url!));
    if (!response.ok) throw new Error(`${angle.label} could not load for publishing.`);
    const blob = await response.blob();
    const mime = blob.type.startsWith("image/") ? blob.type : "image/png";
    const ext = mime === "image/jpeg" ? "jpg" : mime === "image/webp" ? "webp" : "png";
    return { label: angle.label, url: await uploadPrivateTradeAsset(`axonometric-sources/room-angles/${batch}/${i + 1}.${ext}`, blob, mime) };
  }));
  return [{ label: ROOM_MASTER_VIEWS[0].label, url: masterUrl }, ...uploaded];
}