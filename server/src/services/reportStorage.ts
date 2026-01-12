import fs from 'fs';
import path from 'path';
import { AuditReport } from '@figma-audit/shared';

const REPORTS_DIR = path.join(__dirname, '../../data/reports');

// Ensure reports directory exists
function ensureReportsDir(): void {
  if (!fs.existsSync(REPORTS_DIR)) {
    fs.mkdirSync(REPORTS_DIR, { recursive: true });
  }
}

export function saveReport(report: AuditReport): void {
  ensureReportsDir();
  const filepath = path.join(REPORTS_DIR, `${report.id}.json`);
  fs.writeFileSync(filepath, JSON.stringify(report, null, 2));
}

export function getReport(id: string): AuditReport | null {
  const filepath = path.join(REPORTS_DIR, `${id}.json`);
  if (fs.existsSync(filepath)) {
    const content = fs.readFileSync(filepath, 'utf-8');
    return JSON.parse(content);
  }
  return null;
}

export function listReports(): string[] {
  ensureReportsDir();
  return fs
    .readdirSync(REPORTS_DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => f.replace('.json', ''));
}

export function deleteReport(id: string): boolean {
  const filepath = path.join(REPORTS_DIR, `${id}.json`);
  if (fs.existsSync(filepath)) {
    fs.unlinkSync(filepath);
    return true;
  }
  return false;
}
