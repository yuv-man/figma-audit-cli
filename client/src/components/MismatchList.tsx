import { Mismatch } from "@figma-audit/shared";

interface Props {
  reportId: string;
  mismatches: Mismatch[];
  selectedId: string | undefined;
  onSelect: (mismatch: Mismatch) => void;
  onToggleFixed: (mismatchId: string) => void;
  isFixed: (mismatchId: string) => boolean;
}

export default function MismatchList({
  mismatches,
  selectedId,
  onSelect,
  onToggleFixed,
  isFixed,
}: Props) {
  const unfixedCount = mismatches.filter((m) => !isFixed(m.id)).length;

  return (
    <div
      style={{ display: "flex", flexDirection: "column", minHeight: "100%" }}
    >
      <div className="mismatch-list-header">
        Mismatches ({unfixedCount} remaining)
      </div>

      {mismatches.length === 0 ? (
        <p className="no-mismatches">No mismatches found!</p>
      ) : (
        <ul className="mismatch-list">
          {mismatches.map((mismatch) => {
            const fixed = isFixed(mismatch.id);
            const selected = selectedId === mismatch.id;

            return (
              <li
                key={mismatch.id}
                className={`mismatch-item ${selected ? "selected" : ""} ${
                  fixed ? "fixed" : ""
                }`}
                onClick={() => onSelect(mismatch)}
              >
                <div className="mismatch-header">
                  <input
                    type="checkbox"
                    checked={fixed}
                    onChange={(e) => {
                      e.stopPropagation();
                      onToggleFixed(mismatch.id);
                    }}
                    onClick={(e) => e.stopPropagation()}
                    title="Mark as fixed"
                  />
                  <span className="mismatch-content">
                    "{mismatch.figmaElement.content.substring(0, 40)}
                    {mismatch.figmaElement.content.length > 40 ? "..." : ""}"
                  </span>
                </div>

                <div className="mismatch-issues">
                  {mismatch.issues.map((issue, idx) => (
                    <div key={idx} className={`issue ${issue.severity}`}>
                      <span className="issue-type">{issue.type}:</span>
                      <span>
                        Figma <code>{issue.figmaValue}</code>
                        {" vs "}
                        Code <code>{issue.codeValue}</code>
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mismatch-source">
                  {mismatch.domElement.vueComponent ? (
                    <div>
                      <strong>Component:</strong>{" "}
                      {mismatch.domElement.vueComponent.componentName}
                      <br />
                      <strong>File:</strong>{" "}
                      {mismatch.domElement.vueComponent.filePath}
                    </div>
                  ) : (
                    mismatch.domElement.sourceFile
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
