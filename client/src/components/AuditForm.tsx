import { useState, useEffect } from "react";
import toast from "react-hot-toast";
import { useAuditStore } from "../store/auditStore";
import { runAudit, getFrames, FrameInfo } from "../services/api";
import tokenIcon from "../assets/settings.svg";
import magicIcon from "../assets/magic.svg";

export default function AuditForm() {
  const {
    figmaToken,
    lastFileKey,
    lastNodeId,
    rememberToken,
    setFigmaToken,
    setLastFileKey,
    setLastNodeId,
    setRememberToken,
    setCurrentReport,
    setIsLoading,
  } = useAuditStore();

  const [url, setUrl] = useState("");
  const [token, setToken] = useState(figmaToken);
  const [fileKey, setFileKey] = useState(lastFileKey);
  const [nodeId, setNodeId] = useState(lastNodeId);
  const [vueSourceDir, setVueSourceDir] = useState("");
  const [availableFrames, setAvailableFrames] = useState<FrameInfo[]>([]);
  const [selectedFrameName, setSelectedFrameName] = useState<string>("");
  const [isLoadingFrames, setIsLoadingFrames] = useState(false);
  const [viewportWidth, setViewportWidth] = useState<number | "">("");
  const [viewportHeight, setViewportHeight] = useState<number | "">("");
  const [showTokenSettings, setShowTokenSettings] = useState(false);
  const [isFormCollapsed, setIsFormCollapsed] = useState(false);
  const { currentReport } = useAuditStore();

  // Collapse form after report is generated
  useEffect(() => {
    if (currentReport) {
      setIsFormCollapsed(true);
    }
  }, [currentReport]);

  // Fetch available frames when fileKey, nodeId, or token changes
  useEffect(() => {
    const fetchFrames = async () => {
      if (!fileKey || !nodeId || !token) {
        setAvailableFrames([]);
        setSelectedFrameName("");
        return;
      }

      setIsLoadingFrames(true);
      try {
        const frames = await getFrames(fileKey, nodeId, token);
        setAvailableFrames(frames);
        // Auto-select first frame if multiple frames available
        if (frames.length > 0) {
          setSelectedFrameName(frames[0].name);
          // Auto-set viewport to match selected frame dimensions only if not already set
          if (viewportWidth === "") {
            setViewportWidth(frames[0].width);
            setViewportHeight(frames[0].height);
          }
        } else {
          setSelectedFrameName("");
        }
      } catch (error) {
        // Silently fail - node might not have child frames
        setAvailableFrames([]);
        setSelectedFrameName("");
      } finally {
        setIsLoadingFrames(false);
      }
    };

    fetchFrames();
  }, [fileKey, nodeId, token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate
    if (!url || !token || !fileKey || !nodeId) {
      toast.error("Please fill in all fields");
      return;
    }

    // Save settings
    if (rememberToken) {
      setFigmaToken(token);
    }
    setLastFileKey(fileKey);
    setLastNodeId(nodeId);

    // Normalize node ID: convert hyphens to colons (Figma URLs use hyphens, API uses colons)
    const normalizedNodeId = nodeId.replace(/-/g, ":");

    // Run audit
    setIsLoading(true);

    try {
      const report = await runAudit({
        url,
        figmaToken: token,
        fileKey,
        nodeId: normalizedNodeId,
        vueSourceDir: vueSourceDir || undefined,
        frameName: selectedFrameName || undefined,
        viewportWidth: viewportWidth ? Number(viewportWidth) : undefined,
        viewportHeight: viewportHeight ? Number(viewportHeight) : undefined,
      });

      setCurrentReport(report);

      if (report.summary.mismatchCount === 0) {
        toast.success("No mismatches found!");
      } else {
        toast.success(
          `Audit complete. Found ${report.summary.mismatchCount} mismatches.`
        );
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "An error occurred";
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form
      className={`form-card ${isFormCollapsed ? "collapsed" : ""}`}
      onSubmit={handleSubmit}
    >
      <div className="form-header">
        <h2>New Audit</h2>
        <div className="form-header-actions">
          <button
            type="button"
            onClick={() => setShowTokenSettings(!showTokenSettings)}
            className={`btn-icon ${!token ? "warning" : ""}`}
            title={token ? "Token Settings" : "Token Required - Click to Set"}
          >
            <img src={tokenIcon} width={20} height={20} alt="Token" />
          </button>
          {currentReport && (
            <button
              type="button"
              onClick={() => setIsFormCollapsed(!isFormCollapsed)}
              className="btn-icon"
              title={isFormCollapsed ? "Expand Form" : "Collapse Form"}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                {isFormCollapsed ? (
                  <path d="M18 15l-6-6-6 6"></path>
                ) : (
                  <path d="M6 9l6 6 6-6"></path>
                )}
              </svg>
            </button>
          )}
        </div>
      </div>

      {showTokenSettings && (
        <div className="form-group token-settings">
          <label htmlFor="figmaToken">Figma Personal Access Token</label>
          <input
            id="figmaToken"
            type="password"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            placeholder="figd_..."
            required
          />
          <div className="checkbox-group">
            <input
              type="checkbox"
              id="rememberToken"
              checked={rememberToken}
              onChange={(e) => setRememberToken(e.target.checked)}
            />
            <label htmlFor="rememberToken">Remember token</label>
          </div>
        </div>
      )}

      {!isFormCollapsed && (
        <div className="form-grid">
          <div className="form-group">
            <label htmlFor="url">Website URL</label>
            <input
              id="url"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="fileKey">Figma File Key</label>
            <input
              id="fileKey"
              type="text"
              value={fileKey}
              onChange={(e) => setFileKey(e.target.value)}
              placeholder="abc123..."
              required
            />
            <small>
              From URL: figma.com/file/<strong>[FILE_KEY]</strong>/...
            </small>
          </div>

          <div className="form-group">
            <label htmlFor="nodeId">Figma Node/Frame ID</label>
            <input
              id="nodeId"
              type="text"
              value={nodeId}
              onChange={(e) => setNodeId(e.target.value)}
              placeholder="123:456"
              required
            />
            <small>
              From URL: node-id=<strong>[NODE_ID]</strong> (e.g., 3081-60841 or
              3081:60841)
            </small>
          </div>

          {availableFrames.length > 1 && (
            <div className="form-group">
              <label htmlFor="frameName">Select Frame (Optional)</label>
              <select
                id="frameName"
                value={selectedFrameName}
                onChange={(e) => {
                  setSelectedFrameName(e.target.value);
                  // Update viewport to match selected frame
                  const selectedFrame = availableFrames.find(
                    (f) => f.name === e.target.value
                  );
                  if (selectedFrame) {
                    setViewportWidth(selectedFrame.width);
                    setViewportHeight(selectedFrame.height);
                  }
                }}
                disabled={isLoadingFrames}
              >
                {availableFrames.map((frame) => (
                  <option key={frame.id} value={frame.name}>
                    {frame.name} ({frame.width}x{frame.height}px)
                  </option>
                ))}
              </select>
              <small>
                Multiple frames detected. Select which frame to use for the
                audit.
              </small>
            </div>
          )}

          <div className="form-group">
            <label htmlFor="viewportWidth">Viewport Width (px)</label>
            <div
              style={{
                display: "flex",
                gap: "0.5rem",
                alignItems: "center",
                flexWrap: "wrap",
              }}
            >
              <input
                id="viewportWidth"
                type="number"
                value={viewportWidth}
                onChange={(e) =>
                  setViewportWidth(e.target.value ? Number(e.target.value) : "")
                }
                placeholder="Auto (matches Figma frame)"
                min="320"
                max="5000"
                style={{ flex: "1", minWidth: "150px" }}
              />
              <div style={{ display: "flex", gap: "0.25rem" }}>
                <button
                  type="button"
                  onClick={() => {
                    setViewportWidth(375);
                    setViewportHeight(667);
                  }}
                  className="btn btn-small"
                  title="Mobile (375x667)"
                >
                  Mobile
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setViewportWidth(768);
                    setViewportHeight(1024);
                  }}
                  className="btn btn-small"
                  title="Tablet (768x1024)"
                >
                  Tablet
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setViewportWidth(1920);
                    setViewportHeight(1080);
                  }}
                  className="btn btn-small"
                  title="Desktop (1920x1080)"
                >
                  Desktop
                </button>
              </div>
            </div>
            <small>
              Width of the browser viewport for website screenshot. Leave empty
              to match Figma frame width.
            </small>
          </div>

          <div className="form-group">
            <label htmlFor="viewportHeight">Viewport Height (px)</label>
            <input
              id="viewportHeight"
              type="number"
              value={viewportHeight}
              onChange={(e) =>
                setViewportHeight(e.target.value ? Number(e.target.value) : "")
              }
              placeholder="Auto (matches Figma frame)"
              min="240"
              max="5000"
            />
            <small>
              Height of the browser viewport for website screenshot. Leave empty
              to match Figma frame height.
            </small>
          </div>

          <div className="form-group">
            <label htmlFor="vueSourceDir">
              Vue Source Directory (Optional)
            </label>
            <input
              id="vueSourceDir"
              type="text"
              value={vueSourceDir}
              onChange={(e) => setVueSourceDir(e.target.value)}
              placeholder="/path/to/vue/src"
            />
            <small>
              Path to your Vue source files directory. Helps map DOM elements to
              Vue components.
            </small>
          </div>
        </div>
      )}

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={!token}>
          <span>Generate Report</span>
          <img
            src={magicIcon}
            width={24}
            height={24}
            className="magic-icon"
            alt="Magic"
          />
        </button>
      </div>
    </form>
  );
}
