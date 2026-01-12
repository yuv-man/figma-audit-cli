const { chromium } = require("playwright");
const axios = require("axios");
const chalk = require("chalk"); // For colored output

// --- Helpers ---
const toHex = (c) => Math.round(c).toString(16).padStart(2, "0");
const rgbToHex = (r, g, b) => `#${toHex(r)}${toHex(g)}${toHex(b)}`;

function normalizeBrowserColor(colorString) {
  if (!colorString) return null;
  const match = colorString.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (match) {
    const [, r, g, b] = match.map(Number);
    return rgbToHex(r, g, b);
  }
  return colorString;
}

async function getFigmaNodeTree(fileKey, nodeId, token) {
  try {
    const resp = await axios.get(
      `https://api.figma.com/v1/files/${fileKey}/nodes`,
      {
        headers: { "X-Figma-Token": token },
        params: { ids: nodeId },
      }
    );
    return resp.data.nodes[nodeId].document;
  } catch (e) {
    throw new Error(
      `Figma API Error: ${e.response?.status} ${e.response?.statusText}`
    );
  }
}

function scrapeFigmaTree(node, list = []) {
  if (node.visible !== false) {
    if (
      node.type === "TEXT" &&
      node.characters &&
      node.characters.trim().length > 0
    ) {
      let fill = null;
      if (node.fills && node.fills.length > 0) {
        const solidFill = node.fills.find(
          (f) => f.type === "SOLID" && f.visible !== false
        );
        if (solidFill) fill = solidFill.color;
      }
      list.push({
        content: node.characters.trim(),
        styles: {
          fontSize: node.style.fontSize,
          fontWeight: node.style.fontWeight,
          color: fill,
        },
      });
    }
    if (node.children)
      node.children.forEach((child) => scrapeFigmaTree(child, list));
  }
  return list;
}

function scrapeDOMTree() {
  const data = [];
  const elements = document.querySelectorAll(
    "h1, h2, h3, h4, h5, h6, p, span, a, button, li, div"
  );
  elements.forEach((el) => {
    const text = el.innerText ? el.innerText.trim() : "";
    if (text.length > 0 && el.offsetParent !== null) {
      const s = window.getComputedStyle(el);
      let source = "Unknown Source";
      const inspectorEl = el.closest("[data-v-inspector]");
      if (inspectorEl) source = inspectorEl.getAttribute("data-v-inspector");

      data.push({
        content: text,
        styles: {
          fontSize: parseFloat(s.fontSize),
          fontWeight: s.fontWeight,
          color: s.color,
        },
        sourceFile: source,
      });
    }
  });
  return data;
}

// --- Main Exported Function ---
module.exports = async function runAudit(options) {
  const { url, figmaToken, fileKey, nodeId } = options;
  let browser;
  let errors = 0;

  console.log(chalk.blue(`\n🚀 Starting Audit for: ${url}`));

  try {
    // 1. Figma
    const figmaRoot = await getFigmaNodeTree(fileKey, nodeId, figmaToken);
    const figmaLayers = scrapeFigmaTree(figmaRoot);
    console.log(
      chalk.green(`✓ Fetched ${figmaLayers.length} text layers from Figma`)
    );

    // 2. Browser
    browser = await chromium.launch();
    const page = await browser.newPage();
    await page.goto(url, { waitUntil: "networkidle" });
    const domElements = await page.evaluate(scrapeDOMTree);
    console.log(
      chalk.green(`✓ Scanned ${domElements.length} visible DOM elements`)
    );

    // 3. Compare
    console.log(chalk.yellow("\n--- Analysis Results ---\n"));

    figmaLayers.forEach((figmaNode) => {
      const domMatch = domElements.find((d) => d.content === figmaNode.content);
      if (domMatch) {
        const mismatches = [];

        // Size
        if (
          Math.abs(figmaNode.styles.fontSize - domMatch.styles.fontSize) > 1
        ) {
          mismatches.push(
            `Size: Figma ${Math.round(figmaNode.styles.fontSize)}px vs Code ${
              domMatch.styles.fontSize
            }px`
          );
        }

        // Color
        if (figmaNode.styles.color) {
          const fc = figmaNode.styles.color;
          const fHex = rgbToHex(fc.r * 255, fc.g * 255, fc.b * 255);
          const dHex = normalizeBrowserColor(domMatch.styles.color);
          if (fHex !== dHex)
            mismatches.push(`Color: Figma ${fHex} vs Code ${dHex}`);
        }

        if (mismatches.length > 0) {
          errors++;
          console.log(
            chalk.red(`❌ MISMATCH: "${figmaNode.content.substring(0, 30)}..."`)
          );
          console.log(chalk.dim(`   File: ${domMatch.sourceFile}`));
          mismatches.forEach((m) => console.log(chalk.yellow(`   • ${m}`)));
          console.log(""); // newline
        }
      }
    });

    if (errors === 0) {
      console.log(
        chalk.bgGreen.black.bold(" ✨ PASSED: No style mismatches found! ")
      );
    } else {
      console.log(
        chalk.bgRed.white.bold(` 🚨 FAILED: Found ${errors} mismatches. `)
      );
      process.exit(1); // Exit with error code for CI/CD
    }
  } catch (e) {
    console.error(chalk.red("Fatal Error:"), e.message);
    process.exit(1);
  } finally {
    if (browser) await browser.close();
  }
};
