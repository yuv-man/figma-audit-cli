import { Page } from 'playwright';
import { DOMElement } from '@figma-audit/shared';

// Browser-side scraping function as a string to avoid TypeScript metadata issues
const SCRAPE_FUNCTION = `
  (function() {
    const data = [];

    function generateSelector(el) {
      if (el.id) return '#' + el.id;

      const path = [];
      let current = el;

      while (current && current !== document.body) {
        const parent = current.parentElement;
        if (parent) {
          const siblings = Array.from(parent.children).filter(
            (c) => c.tagName === current.tagName
          );
          const index = siblings.indexOf(current) + 1;
          path.unshift(current.tagName.toLowerCase() + ':nth-of-type(' + index + ')');
        }
        current = parent;
      }

      return path.join(' > ');
    }

    let index = 0;
    const elements = document.querySelectorAll(
      'h1, h2, h3, h4, h5, h6, p, span, a, button, li, div, label'
    );

    elements.forEach((el) => {
      const htmlEl = el;
      const text = htmlEl.innerText ? htmlEl.innerText.trim() : '';

      if (text.length > 0 && htmlEl.offsetParent !== null) {
        const s = window.getComputedStyle(el);
        const rect = el.getBoundingClientRect();

        let sourceFile = 'Unknown Source';
        const inspectorEl = el.closest('[data-v-inspector]');
        if (inspectorEl) {
          sourceFile = inspectorEl.getAttribute('data-v-inspector') || sourceFile;
        }

        data.push({
          id: 'dom-' + (index++),
          content: text,
          styles: {
            fontSize: parseFloat(s.fontSize),
            fontWeight: s.fontWeight,
            color: s.color,
          },
          layout: {
            x: rect.x + window.scrollX,
            y: rect.y + window.scrollY,
            width: rect.width,
            height: rect.height,
            paddingTop: parseFloat(s.paddingTop) || 0,
            paddingRight: parseFloat(s.paddingRight) || 0,
            paddingBottom: parseFloat(s.paddingBottom) || 0,
            paddingLeft: parseFloat(s.paddingLeft) || 0,
            marginTop: parseFloat(s.marginTop) || 0,
            marginRight: parseFloat(s.marginRight) || 0,
            marginBottom: parseFloat(s.marginBottom) || 0,
            marginLeft: parseFloat(s.marginLeft) || 0,
          },
          selector: generateSelector(el),
          boundingBox: {
            x: rect.x + window.scrollX,
            y: rect.y + window.scrollY,
            width: rect.width,
            height: rect.height,
          },
          sourceFile: sourceFile,
        });
      }
    });

    return data;
  })();
`;

export async function scrapeDOMElements(page: Page): Promise<DOMElement[]> {
  // Evaluate the string function directly to avoid TypeScript metadata injection
  // Playwright's evaluate can accept a string directly
  const elements = await page.evaluate(SCRAPE_FUNCTION);
  return elements as DOMElement[];
}
