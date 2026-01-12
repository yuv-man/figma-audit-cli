// Audit Request - sent from client to server
export interface AuditRequest {
  url: string;
  figmaToken: string;
  fileKey: string;
  nodeId: string;
  vueSourceDir?: string; // Optional path to Vue source files directory
  frameName?: string; // Optional: name of the child frame to use (e.g., "HP_Desktop", "HP_Mobile")
  viewportWidth?: number; // Optional: viewport width for website screenshot (defaults to Figma frame width)
  viewportHeight?: number; // Optional: viewport height for website screenshot (defaults to Figma frame height)
}

// Text styling properties
export interface TextStyles {
  fontSize: number;
  fontWeight: string | number;
  color: string | null;
}

// Layout and spacing properties
export interface LayoutStyles {
  x: number;
  y: number;
  width: number;
  height: number;
  paddingTop?: number;
  paddingRight?: number;
  paddingBottom?: number;
  paddingLeft?: number;
  marginTop?: number;
  marginRight?: number;
  marginBottom?: number;
  marginLeft?: number;
}

// Bounding box for element positioning
export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Element extracted from Figma
export interface FigmaElement {
  id: string;
  content: string;
  styles: TextStyles;
  layout: LayoutStyles;
  nodeId: string;
}

// Vue component information
export interface VueComponentInfo {
  componentName: string;
  filePath: string;
  lineNumber?: number;
  props?: Record<string, any>;
}

// Element extracted from DOM
export interface DOMElement {
  id: string;
  content: string;
  styles: TextStyles;
  layout: LayoutStyles;
  selector: string;
  boundingBox: BoundingBox;
  sourceFile: string;
  vueComponent?: VueComponentInfo; // Vue component context if available
}

// Types of issues that can be detected
export type MismatchType =
  | "fontSize"
  | "fontWeight"
  | "color"
  | "width"
  | "height"
  | "padding"
  | "margin";

// Individual mismatch issue
export interface MismatchIssue {
  type: MismatchType;
  figmaValue: string | number;
  codeValue: string | number;
  severity: "error" | "warning";
}

// A matched element pair with issues
export interface Mismatch {
  id: string;
  figmaElement: FigmaElement;
  domElement: DOMElement;
  issues: MismatchIssue[];
}

// Summary statistics
export interface AuditSummary {
  totalFigmaElements: number;
  totalDOMElements: number;
  matchedElements: number;
  mismatchCount: number;
}

// Figma frame information
export interface FigmaFrameInfo {
  name: string;
  width: number;
  height: number;
}

// Complete audit report
export interface AuditReport {
  id: string;
  timestamp: string;
  request: Omit<AuditRequest, "figmaToken">;
  screenshotUrl: string;
  figmaScreenshotUrl?: string | null; // Figma design screenshot for overlay comparison
  figmaFrame?: FigmaFrameInfo; // Info about the Figma frame being compared
  figmaElements: FigmaElement[];
  domElements: DOMElement[];
  mismatches: Mismatch[];
  summary: AuditSummary;
}

// API response wrapper
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}
