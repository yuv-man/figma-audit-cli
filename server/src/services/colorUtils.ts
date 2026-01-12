// Color conversion utilities

const toHex = (c: number): string => Math.round(c).toString(16).padStart(2, '0');

export function rgbToHex(r: number, g: number, b: number): string {
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function normalizeBrowserColor(colorString: string | null): string | null {
  if (!colorString) return null;

  // Handle rgb/rgba format
  const match = colorString.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (match) {
    const [, r, g, b] = match.map(Number);
    return rgbToHex(r, g, b);
  }

  // Already hex
  if (colorString.startsWith('#')) {
    return colorString.toLowerCase();
  }

  return colorString;
}

export function figmaColorToHex(color: { r: number; g: number; b: number }): string {
  // Figma colors are 0-1, convert to 0-255
  return rgbToHex(color.r * 255, color.g * 255, color.b * 255);
}
