/** Substitute after translation: catalogue/user values are never translated or parsed. */
export function interpolateFrenchTemplate(template: string, values: unknown[]): string {
  return template.replace(/__MA_VALUE_(\d+)__/g, (_, index: string) => String(values[Number(index)]));
}
