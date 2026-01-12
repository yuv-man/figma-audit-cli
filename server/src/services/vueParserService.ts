import * as fs from 'fs';
import * as path from 'path';

export interface VueComponent {
  name: string;
  filePath: string;
  template: string;
  script: string;
  styles: string[];
  selectors: string[]; // CSS selectors used in template
}

/**
 * Parse a Vue single-file component (.vue file)
 */
export function parseVueFile(filePath: string): VueComponent | null {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const fileName = path.basename(filePath, '.vue');
    const componentName = fileName.charAt(0).toUpperCase() + fileName.slice(1);

    // Extract template block
    const templateMatch = content.match(/<template[^>]*>([\s\S]*?)<\/template>/);
    const template = templateMatch ? templateMatch[1] : '';

    // Extract script block
    const scriptMatch = content.match(/<script[^>]*>([\s\S]*?)<\/script>/);
    const script = scriptMatch ? scriptMatch[1] : '';

    // Extract style blocks (can be multiple)
    const styleMatches = content.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g);
    const styles: string[] = [];
    for (const match of styleMatches) {
      styles.push(match[1]);
    }

    // Extract CSS selectors from template (class and id attributes)
    const selectors: string[] = [];
    const classMatches = template.matchAll(/class=["']([^"']+)["']/g);
    const idMatches = template.matchAll(/id=["']([^"']+)["']/g);
    
    for (const match of classMatches) {
      const classes = match[1].split(/\s+/);
      classes.forEach(cls => {
        if (cls) selectors.push(`.${cls}`);
      });
    }
    
    for (const match of idMatches) {
      if (match[1]) selectors.push(`#${match[1]}`);
    }

    // Extract component name from script if available
    const nameMatch = script.match(/name\s*[:=]\s*['"]([^'"]+)['"]/);
    const finalName = nameMatch ? nameMatch[1] : componentName;

    return {
      name: finalName,
      filePath,
      template,
      script,
      styles,
      selectors,
    };
  } catch (error) {
    console.error(`Error parsing Vue file ${filePath}:`, error);
    return null;
  }
}

/**
 * Recursively find all .vue files in a directory or return single file
 */
export function findVueFiles(dirPath: string): string[] {
  const vueFiles: string[] = [];

  if (!fs.existsSync(dirPath)) {
    console.warn(`Vue source path does not exist: ${dirPath}`);
    return vueFiles;
  }

  const stats = fs.statSync(dirPath);

  // If it's a single file, return it directly
  if (stats.isFile()) {
    if (dirPath.endsWith('.vue')) {
      return [dirPath];
    } else {
      console.warn(`Path is a file but not a .vue file: ${dirPath}`);
      return vueFiles;
    }
  }

  // If it's a directory, traverse it
  if (!stats.isDirectory()) {
    console.warn(`Path is neither a file nor a directory: ${dirPath}`);
    return vueFiles;
  }

  function traverseDir(currentPath: string) {
    const entries = fs.readdirSync(currentPath, { withFileTypes: true });

    for (const entry of entries) {
      const fullPath = path.join(currentPath, entry.name);

      // Skip node_modules and other common directories
      if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') {
        continue;
      }

      if (entry.isDirectory()) {
        traverseDir(fullPath);
      } else if (entry.isFile() && entry.name.endsWith('.vue')) {
        vueFiles.push(fullPath);
      }
    }
  }

  traverseDir(dirPath);
  return vueFiles;
}

/**
 * Build a map of CSS selectors to Vue components
 */
export function buildComponentMap(vueSourceDir: string): Map<string, VueComponent> {
  const componentMap = new Map<string, VueComponent>();
  const vueFiles = findVueFiles(vueSourceDir);

  console.log(`Found ${vueFiles.length} Vue files in ${vueSourceDir}`);

  for (const filePath of vueFiles) {
    const component = parseVueFile(filePath);
    if (component) {
      // Map each selector to the component
      component.selectors.forEach(selector => {
        componentMap.set(selector, component);
      });
      // Also map by component name
      componentMap.set(component.name, component);
    }
  }

  return componentMap;
}

/**
 * Find Vue component for a DOM element based on its selector
 */
export function findComponentForElement(
  selector: string,
  componentMap: Map<string, VueComponent>
): VueComponent | null {
  // Try exact selector match
  if (componentMap.has(selector)) {
    return componentMap.get(selector)!;
  }

  // Try matching by class/id parts
  const parts = selector.split(/\s+/);
  for (const part of parts) {
    if (componentMap.has(part)) {
      return componentMap.get(part)!;
    }
  }

  return null;
}
