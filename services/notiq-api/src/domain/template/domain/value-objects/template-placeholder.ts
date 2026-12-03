// One definition of what a template variable looks like, shared by the
// validators, the variable value object and the renderer, so a key that can be
// declared can always be rendered.
export const VARIABLE_KEY_PATTERN = /^\w+$/;

const PLACEHOLDER_PATTERN = /\{\{\s*(\w+)\s*\}\}/g;

/** Distinct placeholder keys in order of first appearance. */
export function extractPlaceholders(text: string): string[] {
  const keys = new Set<string>();
  for (const match of text.matchAll(PLACEHOLDER_PATTERN)) {
    keys.add(match[1] as string);
  }
  return [...keys];
}

/** Unknown placeholders are left in place so a missing value stays visible. */
export function renderPlaceholders(
  text: string,
  variables: Record<string, string>,
): string {
  return text.replace(
    PLACEHOLDER_PATTERN,
    (placeholder, key: string) => variables[key] ?? placeholder,
  );
}
