/** Use only the submitted project-location line, never infer a city from a phone. */
export function submittedProjectCity(message: string): string {
  return /^[\t ]*Project\s+Location\s*(?:\(City\))?:[\t ]*([^\r\n]*)/im
    .exec(message)?.[1]?.replace(/[\t ]+/g, " ").trim() || "Not provided";
}

/** The legacy approved template has five variables; its replacement has six. */
export function quoteTemplateVariables(
  variables: Record<string, string>,
  includesCity: boolean,
): Record<string, string> {
  return Object.fromEntries(Object.entries(variables).filter(([key]) => includesCity || key !== "6"));
}