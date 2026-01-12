import { chromium } from 'playwright';
import { v4 as uuidv4 } from 'uuid';
import {
  AuditRequest,
  AuditReport,
  AuditSummary,
  FigmaFrameInfo,
} from '@figma-audit/shared';
import { getFigmaNodeTree, scrapeFigmaTree } from './figmaService';
import { scrapeDOMElements } from './scraperService';
import { compareElements } from './comparisonService';
import { captureScreenshot, captureFigmaScreenshot } from './screenshotService';
import { saveReport } from './reportStorage';
import { buildComponentMap, findComponentForElement } from './vueParserService';

export async function runAudit(request: AuditRequest): Promise<AuditReport> {
  const reportId = uuidv4();
  let browser;

  try {
    console.log(`[${reportId}] Starting audit for: ${request.url}`);

    // 1. Fetch Figma data
    console.log(`[${reportId}] Fetching Figma node tree...`);
    let figmaRoot = await getFigmaNodeTree(
      request.fileKey,
      request.nodeId,
      request.figmaToken
    );

    // If frameName is specified and the root has child frames, find and use that frame
    let actualNodeId = request.nodeId;
    if (request.frameName && (figmaRoot as any).children) {
      const childFrames = ((figmaRoot as any).children || []).filter(
        (child: any) => child.type === "FRAME" && child.visible !== false
      );
      
      if (childFrames.length > 0) {
        const foundFrame = childFrames.find(
          (frame: any) => frame.name.toLowerCase() === request.frameName!.toLowerCase()
        );
        
        if (foundFrame) {
          console.log(`[${reportId}] Using specified frame "${foundFrame.name}" (ID: ${foundFrame.id})`);
          actualNodeId = foundFrame.id;
          // Fetch the actual frame node instead of parent
          figmaRoot = await getFigmaNodeTree(
            request.fileKey,
            foundFrame.id,
            request.figmaToken
          );
        } else {
          console.log(`[${reportId}] ⚠️  Frame "${request.frameName}" not found. Available frames:`);
          childFrames.forEach((frame: any) => {
            console.log(`[${reportId}]   - "${frame.name}"`);
          });
          console.log(`[${reportId}] Using parent node instead.`);
        }
      }
    }

    // Get Figma frame dimensions for viewport matching
    const figmaFrameBounds = (figmaRoot as any).absoluteBoundingBox;
    const figmaWidth = figmaFrameBounds?.width ? Math.round(figmaFrameBounds.width) : 1920;
    const figmaHeight = figmaFrameBounds?.height ? Math.round(figmaFrameBounds.height) : 1080;
    const figmaFrameName = (figmaRoot as any).name || 'Unknown Frame';

    const figmaFrame: FigmaFrameInfo = {
      name: figmaFrameName,
      width: figmaWidth,
      height: figmaHeight,
    };

    console.log(`[${reportId}] Figma frame: "${figmaFrameName}" - ${figmaWidth}x${figmaHeight}px`);

    const figmaElements = scrapeFigmaTree(figmaRoot);
    console.log(`[${reportId}] Found ${figmaElements.length} text elements in Figma`);

    // 2. Launch browser with user-specified viewport or Figma frame dimensions
    const viewportWidth = request.viewportWidth || figmaWidth;
    const viewportHeight = request.viewportHeight || figmaHeight;
    console.log(`[${reportId}] Launching browser with viewport ${viewportWidth}x${viewportHeight}...`);
    browser = await chromium.launch();
    const page = await browser.newPage();
    await page.setViewportSize({ width: viewportWidth, height: viewportHeight });
    await page.goto(request.url, { waitUntil: 'networkidle' });

    // 3. Capture website screenshot
    console.log(`[${reportId}] Capturing website screenshot...`);
    const screenshotUrl = await captureScreenshot(page, reportId);

    // 3b. Capture Figma screenshot
    // Use actualNodeId (which may be the selected child frame) instead of original nodeId
    console.log(`[${reportId}] Capturing Figma screenshot...`);
    const figmaScreenshotUrl = await captureFigmaScreenshot(
      request.fileKey,
      actualNodeId, // Use the actual node ID (may be a child frame if frameName was specified)
      request.figmaToken,
      reportId,
      request.frameName // Pass the selected frame name if provided
    );

    // 4. Parse Vue files if source directory provided
    let componentMap: Map<string, any> | null = null;
    if (request.vueSourceDir) {
      console.log(`[${reportId}] Parsing Vue source files from: ${request.vueSourceDir}`);
      componentMap = buildComponentMap(request.vueSourceDir);
    }

    // 5. Scrape DOM elements
    console.log(`[${reportId}] Scraping DOM elements...`);
    let domElements = await scrapeDOMElements(page);
    
    // Enhance DOM elements with Vue component information if available
    if (componentMap) {
      console.log(`[${reportId}] Mapping DOM elements to Vue components...`);
      domElements = domElements.map(element => {
        const component = findComponentForElement(element.selector, componentMap!);
        if (component) {
          return {
            ...element,
            vueComponent: {
              componentName: component.name,
              filePath: component.filePath,
            },
            sourceFile: component.filePath, // Update sourceFile with Vue file path
          };
        }
        return element;
      });
    }
    
    console.log(`[${reportId}] Found ${domElements.length} text elements in DOM`);

    // 6. Compare elements
    console.log(`[${reportId}] Comparing elements...`);
    const mismatches = compareElements(figmaElements, domElements);
    console.log(`[${reportId}] Found ${mismatches.length} mismatches`);

    // 7. Calculate summary
    const matchedElements = figmaElements.filter((f) =>
      domElements.some((d) => d.content === f.content)
    ).length;

    const summary: AuditSummary = {
      totalFigmaElements: figmaElements.length,
      totalDOMElements: domElements.length,
      matchedElements,
      mismatchCount: mismatches.length,
    };

    // 8. Create report
    const report: AuditReport = {
      id: reportId,
      timestamp: new Date().toISOString(),
      request: {
        url: request.url,
        fileKey: request.fileKey,
        nodeId: request.nodeId,
        vueSourceDir: request.vueSourceDir,
      },
      screenshotUrl,
      figmaScreenshotUrl,
      figmaFrame,
      figmaElements,
      domElements,
      mismatches,
      summary,
    };

    // 9. Save report
    saveReport(report);
    console.log(`[${reportId}] Audit complete. Report saved.`);

    return report;
  } finally {
    if (browser) {
      await browser.close();
    }
  }
}
