import { AuditReport } from '@figma-audit/shared';
import { useAuditStore } from '../store/auditStore';
import MismatchList from './MismatchList';
import ScreenshotViewer from './ScreenshotViewer';

interface Props {
  report: AuditReport;
}

export default function ReportViewer({ report }: Props) {
  const {
    selectedMismatch,
    setSelectedMismatch,
    toggleFixed,
    isFixed,
    figmaOverlayOpacity,
    setFigmaOverlayOpacity,
    getOverlayOffset,
    setOverlayOffset,
    getOverlayScale,
    setOverlayScale,
  } = useAuditStore();
  const fixedCount = report.mismatches.filter((m) =>
    isFixed(report.id, m.id)
  ).length;
  
  // Get overlay offset, defaulting to {x: 0, y: 0} if not set
  // This ensures the overlay starts at the top-left corner
  let overlayOffset = getOverlayOffset(report.id);
  if (overlayOffset.x === undefined || overlayOffset.y === undefined) {
    overlayOffset = { x: 0, y: 0 };
  }
  
  const overlayScale = getOverlayScale(report.id);

  return (
    <div className="report-container">
      <div className="report-header">
        <div className="report-title-row">
          <h2>Audit Report</h2>
          {report.figmaFrame && (
            <span className="frame-info">
              Frame: <strong>{report.figmaFrame.name}</strong> ({report.figmaFrame.width}x{report.figmaFrame.height}px)
            </span>
          )}
        </div>
        <div className="summary-stats">
          <span className="stat">
            Figma Elements: <strong>{report.summary.totalFigmaElements}</strong>
          </span>
          <span className="stat">
            DOM Elements: <strong>{report.summary.totalDOMElements}</strong>
          </span>
          <span className="stat">
            Matched: <strong>{report.summary.matchedElements}</strong>
          </span>
          <span className="stat mismatches">
            Mismatches:{' '}
            <strong>
              {report.summary.mismatchCount - fixedCount} / {report.summary.mismatchCount}
            </strong>
          </span>
        </div>
      </div>

      <div className="report-content">
        <div className="mismatch-panel">
          <MismatchList
            reportId={report.id}
            mismatches={report.mismatches}
            selectedId={selectedMismatch?.id}
            onSelect={setSelectedMismatch}
            onToggleFixed={(mismatchId) => toggleFixed(report.id, mismatchId)}
            isFixed={(mismatchId) => isFixed(report.id, mismatchId)}
          />
        </div>

        <div className="screenshot-panel">
          <ScreenshotViewer
            screenshotUrl={report.screenshotUrl}
            figmaScreenshotUrl={report.figmaScreenshotUrl}
            selectedMismatch={selectedMismatch}
            mismatches={report.mismatches}
            figmaOverlayOpacity={figmaOverlayOpacity}
            onOpacityChange={setFigmaOverlayOpacity}
            overlayOffset={overlayOffset}
            onOffsetChange={(offset) => setOverlayOffset(report.id, offset)}
            overlayScale={overlayScale}
            onScaleChange={(scale) => setOverlayScale(report.id, scale)}
          />
        </div>
      </div>
    </div>
  );
}
