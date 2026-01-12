import axios from 'axios';
import { FigmaElement, LayoutStyles, TextStyles } from '@figma-audit/shared';
import { figmaColorToHex } from './colorUtils';

interface FigmaNode {
  id: string;
  name: string;
  type: string;
  visible?: boolean;
  characters?: string;
  style?: {
    fontSize?: number;
    fontWeight?: number;
    fontFamily?: string;
    fontPostScriptName?: string;
    textAlignHorizontal?: string;
    textAlignVertical?: string;
    letterSpacing?: {
      value: number;
      unit: string;
    };
    lineHeightPx?: number;
    lineHeightPercent?: number;
  };
  // Character-level style overrides (for mixed styles within text)
  characterStyleOverrides?: number[];
  styleOverrideTable?: {
    [key: number]: {
      fontSize?: number;
      fontWeight?: number;
      fills?: Array<{
        type: string;
        visible?: boolean;
        color?: { r: number; g: number; b: number };
      }>;
    };
  };
  fills?: Array<{
    type: string;
    visible?: boolean;
    color?: { r: number; g: number; b: number };
  }>;
  absoluteBoundingBox?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  paddingLeft?: number;
  paddingRight?: number;
  paddingTop?: number;
  paddingBottom?: number;
  // Auto-layout properties that can help determine spacing/margin
  layoutMode?: 'HORIZONTAL' | 'VERTICAL' | 'NONE';
  itemSpacing?: number;
  // Constraints that might affect positioning
  constraints?: {
    horizontal: string;
    vertical: string;
  };
  children?: FigmaNode[];
}

/**
 * Recursively find a node by ID in the Figma document tree
 */
function findNodeById(node: any, targetId: string): any | null {
  if (node.id === targetId) {
    return node;
  }
  if (node.children) {
    for (const child of node.children) {
      const found = findNodeById(child, targetId);
      if (found) return found;
    }
  }
  return null;
}

export async function getFigmaNodeTree(
  fileKey: string,
  nodeId: string,
  token: string
): Promise<FigmaNode> {
  try {
    // Normalize node ID: Figma URLs use hyphens (3081-60841) but API expects colons (3081:60841)
    const normalizedNodeId = nodeId.replace(/-/g, ':');

    // First try the /nodes endpoint
    const resp = await axios.get(
      `https://api.figma.com/v1/files/${fileKey}/nodes`,
      {
        headers: { 'X-Figma-Token': token },
        params: { ids: normalizedNodeId },
      }
    );

    if (!resp.data || !resp.data.nodes) {
      throw new Error('Invalid response structure from Figma API');
    }

    const nodeData = resp.data.nodes[normalizedNodeId];
    if (!nodeData) {
      throw new Error(`Node ${normalizedNodeId} not found in Figma file ${fileKey}. Make sure the node ID is correct.`);
    }

    if (!nodeData.document) {
      throw new Error(`Document data not found for node ${normalizedNodeId}`);
    }

    const document = nodeData.document;

    // Enhanced debug logging for text nodes
    if (document.type === 'TEXT') {
      console.log(`[DEBUG] Text node "${document.characters?.substring(0, 30)}":`, {
        fontSize: document.style?.fontSize,
        fontWeight: document.style?.fontWeight,
        style: document.style,
        hasStyleOverrideTable: !!document.styleOverrideTable,
        styleOverrideTable: document.styleOverrideTable,
        hasCharacterStyleOverrides: !!document.characterStyleOverrides,
        characterStyleOverrides: document.characterStyleOverrides,
        absoluteBoundingBox: document.absoluteBoundingBox,
        // Try to get computed fontSize from bounding box
        computedFromHeight: document.absoluteBoundingBox?.height ? Math.round(document.absoluteBoundingBox.height / 1.2) : null,
      });
    }

    // If fontSize is missing or seems wrong, try getting from the full file
    // This gives us access to text styles that might be applied
    if (document.type === 'TEXT' && (!document.style?.fontSize || document.style.fontSize < 10)) {
      console.log(`[DEBUG] fontSize seems incorrect (${document.style?.fontSize}), trying /file endpoint...`);
      
      try {
        const fileResp = await axios.get(
          `https://api.figma.com/v1/files/${fileKey}`,
          {
            headers: { 'X-Figma-Token': token },
          }
        );

        if (fileResp.data?.document) {
          const foundNode = findNodeById(fileResp.data.document, normalizedNodeId);
          if (foundNode && foundNode.style?.fontSize) {
            console.log(`[DEBUG] Found fontSize ${foundNode.style.fontSize} from /file endpoint`);
            // Update the document with the correct fontSize
            document.style = { ...document.style, ...foundNode.style };
          }
        }
      } catch (fileError) {
        console.warn(`[DEBUG] Could not fetch from /file endpoint:`, fileError);
      }
    }

    return document;
  } catch (e: any) {
    if (e.response) {
      throw new Error(
        `Figma API Error: ${e.response.status} ${e.response.statusText || e.message}`
      );
    }
    throw new Error(`Figma API Error: ${e.message}`);
  }
}

/**
 * Extract fontSize from a Figma text node, checking multiple possible locations
 */
function extractFontSize(node: FigmaNode): number {
  let fontSize: number | undefined;

  // 1. Check character-level style overrides (for mixed styles within text)
  if (node.characterStyleOverrides && node.characterStyleOverrides.length > 0 && node.styleOverrideTable) {
    // Check the first character's override
    const firstOverrideIndex = node.characterStyleOverrides[0];
    if (firstOverrideIndex !== 0 && node.styleOverrideTable[firstOverrideIndex]) {
      const override = node.styleOverrideTable[firstOverrideIndex];
      if (override.fontSize !== undefined && override.fontSize > 0) {
        fontSize = override.fontSize;
        console.log(`[DEBUG] Using fontSize from character override: ${fontSize}`);
      }
    }
    
    // Also check all overrides to find a valid fontSize
    if (!fontSize) {
      for (let i = 0; i < node.characterStyleOverrides.length; i++) {
        const overrideIndex = node.characterStyleOverrides[i];
        if (overrideIndex !== 0 && node.styleOverrideTable[overrideIndex]) {
          const override = node.styleOverrideTable[overrideIndex];
          if (override.fontSize !== undefined && override.fontSize > 0) {
            fontSize = override.fontSize;
            console.log(`[DEBUG] Using fontSize from character override at index ${i}: ${fontSize}`);
            break;
          }
        }
      }
    }
  }

  // 2. Check node-level style
  if (!fontSize && node.style?.fontSize !== undefined && node.style.fontSize > 0) {
    fontSize = node.style.fontSize;
    console.log(`[DEBUG] Using fontSize from node style: ${fontSize}`);
  }

  // 3. Fallback: calculate from bounding box height
  // Text height is typically 1.2-1.5x the fontSize (depending on line-height)
  if (!fontSize && node.absoluteBoundingBox?.height) {
    const estimatedSize = Math.round(node.absoluteBoundingBox.height / 1.2);
    if (estimatedSize > 0) {
      fontSize = estimatedSize;
      console.log(`[DEBUG] Estimated fontSize from bounding box height (${node.absoluteBoundingBox.height}px): ${fontSize}px`);
    }
  }

  if (!fontSize || fontSize === 0) {
    console.warn(`[DEBUG] Could not extract fontSize for node "${node.characters?.substring(0, 30)}"`);
    return 0;
  }

  return fontSize;
}

/**
 * Extract fontWeight from a Figma text node
 */
function extractFontWeight(node: FigmaNode): number {
  // Check character-level overrides first
  if (node.characterStyleOverrides && node.characterStyleOverrides.length > 0 && node.styleOverrideTable) {
    const firstOverrideIndex = node.characterStyleOverrides[0];
    if (firstOverrideIndex !== 0 && node.styleOverrideTable[firstOverrideIndex]) {
      const override = node.styleOverrideTable[firstOverrideIndex];
      if (override.fontWeight !== undefined) {
        return override.fontWeight;
      }
    }
  }

  // Check node-level style
  if (node.style?.fontWeight !== undefined) {
    return node.style.fontWeight;
  }

  return 400; // Default normal weight
}

/**
 * Calculate margin from Figma node spacing/positioning
 * Note: Figma doesn't have direct margin, so we calculate from spacing or set to 0
 */
function extractMargin(node: FigmaNode, parent?: FigmaNode): {
  marginTop?: number;
  marginRight?: number;
  marginBottom?: number;
  marginLeft?: number;
} {
  const margin: {
    marginTop?: number;
    marginRight?: number;
    marginBottom?: number;
    marginLeft?: number;
  } = {};

  // If parent has auto-layout with itemSpacing, we can estimate margin
  // For now, we'll set margins to 0 or undefined since Figma doesn't store them directly
  // The comparison will still work - it will compare 0 (Figma) vs actual DOM margin values
  
  // TODO: Could calculate margin from:
  // - itemSpacing in auto-layout parents
  // - Position relative to siblings
  // - Constraints and positioning

  return margin;
}

interface RootBoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function scrapeFigmaTree(
  node: FigmaNode,
  list: FigmaElement[] = [],
  index = { current: 0 },
  parent?: FigmaNode,
  rootBoundingBox?: RootBoundingBox
): FigmaElement[] {
  // On first call, capture the root node's bounding box
  // All child positions will be relative to this
  if (!rootBoundingBox && node.absoluteBoundingBox) {
    rootBoundingBox = {
      x: node.absoluteBoundingBox.x,
      y: node.absoluteBoundingBox.y,
      width: node.absoluteBoundingBox.width,
      height: node.absoluteBoundingBox.height,
    };
  }

  if (node.visible !== false) {
    if (
      node.type === 'TEXT' &&
      node.characters &&
      node.characters.trim().length > 0
    ) {
      // Extract color from fills
      let color: string | null = null;
      if (node.fills && node.fills.length > 0) {
        const solidFill = node.fills.find(
          (f) => f.type === 'SOLID' && f.visible !== false
        );
        if (solidFill?.color) {
          color = figmaColorToHex(solidFill.color);
        }
      }

      // Check character-level color overrides
      if (!color && node.characterStyleOverrides && node.characterStyleOverrides.length > 0 && node.styleOverrideTable) {
        const firstOverrideIndex = node.characterStyleOverrides[0];
        if (firstOverrideIndex !== 0 && node.styleOverrideTable[firstOverrideIndex]) {
          const override = node.styleOverrideTable[firstOverrideIndex];
          if (override.fills && override.fills.length > 0) {
            const solidFill = override.fills.find(
              (f) => f.type === 'SOLID' && f.visible !== false
            );
            if (solidFill?.color) {
              color = figmaColorToHex(solidFill.color);
            }
          }
        }
      }

      // Extract bounding box - make positions relative to root frame
      const absoluteBbox = node.absoluteBoundingBox || { x: 0, y: 0, width: 0, height: 0 };
      const bbox = {
        x: rootBoundingBox ? absoluteBbox.x - rootBoundingBox.x : absoluteBbox.x,
        y: rootBoundingBox ? absoluteBbox.y - rootBoundingBox.y : absoluteBbox.y,
        width: absoluteBbox.width,
        height: absoluteBbox.height,
      };

      // Extract margin (will be 0/undefined since Figma doesn't store margin directly)
      const margin = extractMargin(node, parent);

      const styles: TextStyles = {
        fontSize: extractFontSize(node),
        fontWeight: extractFontWeight(node),
        color,
      };

      const layout: LayoutStyles = {
        x: bbox.x,
        y: bbox.y,
        width: bbox.width,
        height: bbox.height,
        paddingTop: node.paddingTop,
        paddingRight: node.paddingRight,
        paddingBottom: node.paddingBottom,
        paddingLeft: node.paddingLeft,
        marginTop: margin.marginTop,
        marginRight: margin.marginRight,
        marginBottom: margin.marginBottom,
        marginLeft: margin.marginLeft,
      };

      list.push({
        id: `figma-${index.current++}`,
        content: node.characters.trim(),
        styles,
        layout,
        nodeId: node.id,
      });
    }

    if (node.children) {
      node.children.forEach((child) => scrapeFigmaTree(child, list, index, node, rootBoundingBox));
    }
  }

  return list;
}
