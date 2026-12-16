// The three-part maker presentation email links to three private pages. Each one
// only opens for an invited address, so the email is refused unless the recipient
// already holds live access to all three — a link that opens nothing is worse than no link.
export type MakerPresentationAccess = { makerPreview: boolean; presentation: boolean; example: boolean }

export function makerPresentationGaps(access: MakerPresentationAccess): string[] {
  const gaps: string[] = []
  if (!access.makerPreview) gaps.push('the private maker preview')
  if (!access.presentation) gaps.push('the gallery presentation')
  if (!access.example) gaps.push('the 3D example presentation')
  return gaps
}

export function makerPresentationRefusal(gaps: string[]): string | null {
  return gaps.length ? `This address has not been invited to ${gaps.join(', ')}.` : null
}
