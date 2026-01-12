import {
  FigmaElement,
  DOMElement,
  Mismatch,
  MismatchIssue,
} from '@figma-audit/shared';
import { normalizeBrowserColor } from './colorUtils';

interface ComparisonConfig {
  fontSizeTolerance: number;
  sizeTolerance: number;
  paddingTolerance: number;
}

const DEFAULT_CONFIG: ComparisonConfig = {
  fontSizeTolerance: 1, // 1px tolerance for font size
  sizeTolerance: 5, // 5px tolerance for dimensions
  paddingTolerance: 3, // 3px tolerance for padding/margin
};

export function compareElements(
  figmaElements: FigmaElement[],
  domElements: DOMElement[],
  config = DEFAULT_CONFIG
): Mismatch[] {
  const mismatches: Mismatch[] = [];
  let mismatchIndex = 0;

  figmaElements.forEach((figma) => {
    // Find matching DOM element by exact text content
    const dom = domElements.find((d) => d.content === figma.content);

    if (dom) {
      const issues: MismatchIssue[] = [];

      // Font size comparison
      const fontSizeDiff = Math.abs(figma.styles.fontSize - dom.styles.fontSize);
      if (fontSizeDiff > config.fontSizeTolerance) {
        issues.push({
          type: 'fontSize',
          figmaValue: `${Math.round(figma.styles.fontSize)}px`,
          codeValue: `${dom.styles.fontSize}px`,
          severity: 'error',
        });
      }

      // Font weight comparison
      const figmaWeight = Number(figma.styles.fontWeight);
      const domWeight = Number(dom.styles.fontWeight);
      if (figmaWeight !== domWeight) {
        issues.push({
          type: 'fontWeight',
          figmaValue: figmaWeight,
          codeValue: domWeight,
          severity: 'warning',
        });
      }

      // Color comparison
      if (figma.styles.color) {
        const figmaHex = figma.styles.color.toLowerCase();
        const domHex = normalizeBrowserColor(dom.styles.color)?.toLowerCase();
        if (figmaHex !== domHex) {
          issues.push({
            type: 'color',
            figmaValue: figmaHex,
            codeValue: domHex || 'none',
            severity: 'error',
          });
        }
      }

      // Width comparison
      const widthDiff = Math.abs(figma.layout.width - dom.layout.width);
      if (widthDiff > config.sizeTolerance) {
        issues.push({
          type: 'width',
          figmaValue: `${Math.round(figma.layout.width)}px`,
          codeValue: `${Math.round(dom.layout.width)}px`,
          severity: 'warning',
        });
      }

      // Height comparison
      const heightDiff = Math.abs(figma.layout.height - dom.layout.height);
      if (heightDiff > config.sizeTolerance) {
        issues.push({
          type: 'height',
          figmaValue: `${Math.round(figma.layout.height)}px`,
          codeValue: `${Math.round(dom.layout.height)}px`,
          severity: 'warning',
        });
      }

      // Padding comparison (if Figma has padding data)
      const paddingProps = ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'] as const;
      paddingProps.forEach((prop) => {
        const figmaVal = figma.layout[prop];
        const domVal = dom.layout[prop];
        // Compare if both values exist, or if one exists and the other is 0
        if (figmaVal !== undefined && domVal !== undefined) {
          const diff = Math.abs(figmaVal - domVal);
          if (diff > config.paddingTolerance) {
            issues.push({
              type: 'padding',
              figmaValue: `${prop}: ${figmaVal}px`,
              codeValue: `${prop}: ${domVal}px`,
              severity: 'warning',
            });
          }
        } else if (figmaVal !== undefined && figmaVal > 0 && (!domVal || domVal === 0)) {
          // Figma has padding but DOM doesn't
          issues.push({
            type: 'padding',
            figmaValue: `${prop}: ${figmaVal}px`,
            codeValue: `${prop}: 0px`,
            severity: 'warning',
          });
        } else if (domVal !== undefined && domVal > 0 && (!figmaVal || figmaVal === 0)) {
          // DOM has padding but Figma doesn't
          issues.push({
            type: 'padding',
            figmaValue: `${prop}: 0px`,
            codeValue: `${prop}: ${domVal}px`,
            severity: 'warning',
          });
        }
      });

      // Margin comparison
      const marginProps = ['marginTop', 'marginRight', 'marginBottom', 'marginLeft'] as const;
      marginProps.forEach((prop) => {
        const figmaVal = figma.layout[prop];
        const domVal = dom.layout[prop];
        // Compare if both values exist, or if one exists and the other is 0
        if (figmaVal !== undefined && domVal !== undefined) {
          const diff = Math.abs(figmaVal - domVal);
          if (diff > config.paddingTolerance) {
            issues.push({
              type: 'margin',
              figmaValue: `${prop}: ${figmaVal}px`,
              codeValue: `${prop}: ${domVal}px`,
              severity: 'warning',
            });
          }
        } else if (figmaVal !== undefined && figmaVal > 0 && (!domVal || domVal === 0)) {
          // Figma has margin but DOM doesn't
          issues.push({
            type: 'margin',
            figmaValue: `${prop}: ${figmaVal}px`,
            codeValue: `${prop}: 0px`,
            severity: 'warning',
          });
        } else if (domVal !== undefined && domVal > 0 && (!figmaVal || figmaVal === 0)) {
          // DOM has margin but Figma doesn't
          issues.push({
            type: 'margin',
            figmaValue: `${prop}: 0px`,
            codeValue: `${prop}: ${domVal}px`,
            severity: 'warning',
          });
        }
      });

      // If there are any issues, add to mismatches
      if (issues.length > 0) {
        mismatches.push({
          id: `mismatch-${mismatchIndex++}`,
          figmaElement: figma,
          domElement: dom,
          issues,
        });
      }
    }
  });

  return mismatches;
}
