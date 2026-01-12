import { Page } from "playwright";
import path from "path";
import fs from "fs";
import axios from "axios";
import { getFigmaNodeTree } from "./figmaService";

const SCREENSHOTS_DIR = path.join(__dirname, "../../screenshots");

// Ensure screenshots directory exists
function ensureScreenshotsDir(): void {
  if (!fs.existsSync(SCREENSHOTS_DIR)) {
    fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
  }
}

export async function captureScreenshot(
  page: Page,
  reportId: string
): Promise<string> {
  ensureScreenshotsDir();

  const filename = `${reportId}.png`;
  const filepath = path.join(SCREENSHOTS_DIR, filename);

  await page.screenshot({
    path: filepath,
    fullPage: true,
  });

  // Return the URL path for the screenshot
  return `/screenshots/${filename}`;
}

export function deleteScreenshot(reportId: string): void {
  const filepath = path.join(SCREENSHOTS_DIR, `${reportId}.png`);
  if (fs.existsSync(filepath)) {
    fs.unlinkSync(filepath);
  }
  // Also delete Figma screenshot if exists
  const figmaFilepath = path.join(SCREENSHOTS_DIR, `${reportId}-figma.png`);
  if (fs.existsSync(figmaFilepath)) {
    fs.unlinkSync(figmaFilepath);
  }
}

/**
 * Capture Figma screenshot for a specific node
 * Uses the /images endpoint to get only the specified node's image,
 * not the entire file. This is more efficient and gives us exactly
 * what we need for comparison.
 *
 * Note: If the node is a FRAME or GROUP, the image will include all children.
 * To get only the specific node without children, ensure you're using
 * the exact node ID of the element you want, not a parent container.
 */
export async function captureFigmaScreenshot(
  fileKey: string,
  nodeId: string,
  token: string,
  reportId: string,
  frameName?: string // Optional: name of the child frame to use (e.g., "HP_Desktop", "HP_Mobile")
): Promise<string | null> {
  ensureScreenshotsDir();

  try {
    // Normalize node ID: Figma URLs use hyphens (3081-60841) but API expects colons (3081:60841)
    const normalizedNodeId = nodeId.replace(/-/g, ":");

    // First, get the node info to check its type and bounding box
    // This helps us understand what we're requesting
    let actualNodeId = normalizedNodeId;
    try {
      const nodeInfo = await getFigmaNodeTree(fileKey, nodeId, token);
      const nodeType = (nodeInfo as any).type;
      const bbox = (nodeInfo as any).absoluteBoundingBox;
      const children = (nodeInfo as any).children || [];

      console.log(
        `[${reportId}] Requesting Figma image for node type: ${nodeType}`
      );
      if (bbox) {
        console.log(
          `[${reportId}] Node bounding box: ${bbox.width}x${bbox.height}px at (${bbox.x}, ${bbox.y})`
        );
      }

      // Check if this node has child frames (like HP_Desktop, HP_Mobile, HP_3440)
      const childFrames = children.filter(
        (child: any) => child.type === "FRAME" && child.visible !== false
      );

      if (childFrames.length > 1) {
        // Multiple child frames detected - use the specified frame name or first one
        let selectedFrame = childFrames[0]; // Default to first

        if (frameName) {
          // Try to find frame by name (case-insensitive)
          const foundFrame = childFrames.find(
            (frame: any) => frame.name.toLowerCase() === frameName.toLowerCase()
          );
          if (foundFrame) {
            selectedFrame = foundFrame;
          } else {
            console.log(
              `[${reportId}] ⚠️  Frame "${frameName}" not found. Available frames:`
            );
            childFrames.forEach((frame: any) => {
              console.log(`[${reportId}]   - "${frame.name}"`);
            });
            console.log(
              `[${reportId}] ⚠️  Using first frame "${selectedFrame.name}" instead.`
            );
          }
        } else {
          console.log(
            `[${reportId}] ⚠️  Multiple child frames detected but no frameName specified. Using first frame.`
          );
        }

        actualNodeId = selectedFrame.id;

        console.log(
          `[${reportId}] Detected ${childFrames.length} child frames:`
        );
        childFrames.forEach((frame: any, index: number) => {
          const frameBbox = frame.absoluteBoundingBox;
          const isSelected =
            frame.id === selectedFrame.id ? " ← Using this one" : "";
          console.log(
            `[${reportId}]   ${index + 1}. "${frame.name}" (ID: ${
              frame.id
            }) - ${frameBbox?.width || "?"}x${
              frameBbox?.height || "?"
            }px${isSelected}`
          );
        });
        console.log(
          `[${reportId}] ✅ Using frame "${selectedFrame.name}" to get a single frame image.`
        );
      } else if (childFrames.length === 1) {
        // Single child frame - use it instead of parent
        const childFrame = childFrames[0];
        actualNodeId = childFrame.id;
        console.log(
          `[${reportId}] ✅ Found single child frame "${childFrame.name}", using it instead of parent.`
        );
      } else if (
        nodeType === "FRAME" ||
        nodeType === "GROUP" ||
        nodeType === "COMPONENT" ||
        nodeType === "INSTANCE"
      ) {
        console.log(
          `[${reportId}] Warning: Node is a ${nodeType}, image will include all children`
        );
      }
    } catch (nodeError) {
      console.warn(
        `[${reportId}] Could not fetch node info, proceeding with image request:`,
        nodeError
      );
    }

    // Get the image URL from Figma API using the /images endpoint
    // This endpoint returns only the specified node's image, not the whole file
    // Use actualNodeId which may have been changed to a child frame if multiple frames were detected
    const response = await axios.get(
      `https://api.figma.com/v1/images/${fileKey}`,
      {
        params: {
          ids: actualNodeId, // Use actualNodeId (may be a child frame if multiple frames detected)
          format: "png",
          scale: 1, // Use scale 1 to get exact dimensions (1x = actual pixel size)
        },
        headers: { "X-Figma-Token": token },
      }
    );

    if (!response.data?.images?.[actualNodeId]) {
      console.warn(
        `[${reportId}] No image URL returned for Figma node ${actualNodeId}`
      );
      return null;
    }

    const imageUrl = response.data.images[actualNodeId];
    console.log(`[${reportId}] Figma image URL: ${imageUrl}`);

    // Download the image and save it locally
    const imageResponse = await axios.get(imageUrl, {
      responseType: "arraybuffer",
    });

    const filename = `${reportId}-figma.png`;
    const filepath = path.join(SCREENSHOTS_DIR, filename);

    fs.writeFileSync(filepath, imageResponse.data);

    console.log(`[${reportId}] Figma screenshot saved to ${filepath}`);
    return `/screenshots/${filename}`;
  } catch (error: any) {
    if (error.response) {
      console.error(
        `[${reportId}] Failed to capture Figma screenshot:`,
        error.response.data || error.message
      );
    } else {
      console.error(
        `[${reportId}] Failed to capture Figma screenshot:`,
        error.message
      );
    }
    return null;
  }
}
