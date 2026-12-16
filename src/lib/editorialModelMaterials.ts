type Role = "base" | "top" | "ignore";
// Audited supplier exports whose materials carry no names, so roles are fixed per material index
// (checked against each file's geometry and baked textures). These exact file revisions only:
// a re-export gets a new file name and must be audited again, never guessed.
const B: Role = "base", T: Role = "top", X: Role = "ignore";
const rift7: Role[] = [B, B, B, B, X, T, T]; // oak structure, floor glides, travertine top
const stone2: Role[] = [T, T]; // one stone throughout
const oak4: Role[] = [B, B, B, B]; // oak throughout
const auditedFiles: Record<string, Role[]> = {
  // Rift CTS
  "w-108-d-108-h-28-cm-1793853908872.glb": rift7,
  "w-128-d-128-h-28-cm---bleached-oak-or-smoked-1793877869830.glb": rift7,
  "w-148-d-148-h-28-cm---bleached-oak-or-smoked-1793877899696.glb": [B, B, B, B, T, T],
  "w-168-d-88-h-28-cm---bleached-oak-or-smoked-1793877910846.glb": rift7,
  // Mono CLS Console
  "w-80-x-d-42-x-h-80-cm-1793879920321.glb": stone2,
  "w-120-x-d-42-x-h-80-cm-1793879923135.glb": stone2,
  "w-160-x-d-42-x-h-80-cm-1793879925628.glb": stone2,
  // Mono STS (the 34 cm export adds an untextured underside plate)
  "w-34-x-d-26-x-h-40-cm-1793880384653.glb": [T, T, X],
  "w-42-x-d-32-x-h-44-cm-1793880379696.glb": stone2,
  // Rift CTW Coffee Table
  "w-160-x-d-82-x-h-28-cm-1793878853746.glb": oak4,
  "w-180-x-d-82-x-h-28-cm-1793878859159.glb": oak4,
  "w-200-x-d-82-x-h-28-cm-1793878862308.glb": oak4,
  "w-220-x-d-82-x-h-28-cm-1793878863539.glb": oak4,
  // Yoma CLW Console: oak carcass, travertine frame and top, untextured interior, dark fronts
  "default-1793853218274.glb": [B, B, B, B, T, T, X, X],
};
export function editorialUnnamedMaterialRole(url: string, index: number, count: number): Role | null {
  const roles = auditedFiles[url.split("?")[0]?.split("/").pop() ?? ""];
  if (!roles || roles.length !== count || index < 0 || index >= count) return null;
  return roles[index] ?? null;
}
