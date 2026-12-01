// A comma inside parentheses, as in rgba(...), belongs to its value.
const declarationsOf = (styles: string[]): string[] => styles.flatMap((style) => style.split(/,(?![^(]*\))/));

const IMPORTANT = /\s*!important\s*$/i;

// The declarations Mermaid inlines on an element. A renderer that appends its
// own !important to each makes one already marked !important invalid CSS,
// which the browser drops; one that inlines it as written keeps its value.
export function inlinedPropertiesOf(styles: string[], appendsImportant: boolean): Record<string, string> {
  const kept = declarationsOf(styles).flatMap((raw) => {
    if (!IMPORTANT.test(raw)) {
      return [raw];
    }

    return appendsImportant ? [] : [raw.replace(IMPORTANT, "")];
  });

  return propertiesOf(kept);
}

// Follow Mermaid's declaration ordering and unsetting semantics.
export function propertiesOf(styles: string[]): Record<string, string> {
  const properties: Record<string, string> = {};

  for (const raw of declarationsOf(styles)) {
    if (!raw.includes(":")) {
      continue;
    }

    const [property = "", value] = raw.split(":");
    const key = property.trim().toLowerCase();

    if (!key) {
      continue;
    }

    if (value?.trim()) {
      properties[key] = value.trim();
    } else {
      delete properties[key];
    }
  }

  return properties;
}
