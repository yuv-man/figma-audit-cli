import { useRef, useEffect, useState, useCallback } from 'react';
import { Mismatch } from '@figma-audit/shared';

interface OverlayOffset {
  x: number;
  y: number;
}

interface Props {
  screenshotUrl: string;
  figmaScreenshotUrl?: string | null;
  selectedMismatch: Mismatch | null;
  mismatches: Mismatch[];
  figmaOverlayOpacity: number;
  onOpacityChange: (opacity: number) => void;
  overlayOffset: OverlayOffset;
  onOffsetChange: (offset: OverlayOffset) => void;
  overlayScale: number;
  onScaleChange: (scale: number) => void;
}

export default function ScreenshotViewer({
  screenshotUrl,
  figmaScreenshotUrl,
  selectedMismatch,
  mismatches,
  figmaOverlayOpacity,
  onOpacityChange,
  overlayOffset,
  onOffsetChange,
  overlayScale,
  onScaleChange,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const topScrollbarRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const figmaImageRef = useRef<HTMLImageElement>(null);
  const [zoom, setZoom] = useState(1);
  const [imageSize, setImageSize] = useState({
    width: 0,
    height: 0,
    naturalWidth: 0,
    naturalHeight: 0,
  });
  const [figmaImageSize, setFigmaImageSize] = useState({
    naturalWidth: 0,
    naturalHeight: 0,
  });
  const [scaleFactor, setScaleFactor] = useState(1);

  // Calculate scale factor whenever either image size changes
  useEffect(() => {
    if (imageSize.naturalWidth > 0 && figmaImageSize.naturalWidth > 0) {
      const scaleX = imageSize.naturalWidth / figmaImageSize.naturalWidth;
      const scaleY = imageSize.naturalHeight / figmaImageSize.naturalHeight;
      // Use average scale factor for better alignment
      const avgScale = (scaleX + scaleY) / 2;
      setScaleFactor(avgScale);
      console.log(`[ScreenshotViewer] Scale factor calculated: ${avgScale.toFixed(3)} (website: ${imageSize.naturalWidth}x${imageSize.naturalHeight}, figma image: ${figmaImageSize.naturalWidth}x${figmaImageSize.naturalHeight})`);
      console.log(`[ScreenshotViewer] Figma overlay will be sized to: ${(figmaImageSize.naturalWidth * avgScale).toFixed(0)}x${(figmaImageSize.naturalHeight * avgScale).toFixed(0)}px`);
    }
  }, [imageSize.naturalWidth, imageSize.naturalHeight, figmaImageSize.naturalWidth, figmaImageSize.naturalHeight]);

  const handleImageLoad = useCallback(
    (e: React.SyntheticEvent<HTMLImageElement>) => {
      const img = e.currentTarget;
      const displayWidth = img.naturalWidth;
      const displayHeight = img.naturalHeight;
      setImageSize({
        width: displayWidth,
        height: displayHeight,
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
      });
    },
    []
  );

  const handleFigmaImageLoad = useCallback(
    (e: React.SyntheticEvent<HTMLImageElement>) => {
      const img = e.currentTarget;
      setFigmaImageSize({
        naturalWidth: img.naturalWidth,
        naturalHeight: img.naturalHeight,
      });
    },
    []
  );

  // Handle zoom with mouse wheel
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const delta = e.deltaY > 0 ? 0.9 : 1.1;
        setZoom((prev) => Math.max(0.25, Math.min(3, prev * delta)));
      }
    };

    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      container.removeEventListener('wheel', handleWheel);
    };
  }, []);

  // Calculate scale factor for overlay positioning
  const scale = zoom;

  // Sync horizontal scroll between top scrollbar and main panel
  useEffect(() => {
    const container = containerRef.current;
    const topScrollbar = topScrollbarRef.current;
    if (!container || !topScrollbar) return;

    let isSyncing = false;

    const handleMainScroll = () => {
      if (!isSyncing) {
        isSyncing = true;
        topScrollbar.scrollLeft = container.scrollLeft;
        isSyncing = false;
      }
    };

    const handleTopScroll = () => {
      if (!isSyncing) {
        isSyncing = true;
        container.scrollLeft = topScrollbar.scrollLeft;
        isSyncing = false;
      }
    };

    container.addEventListener('scroll', handleMainScroll);
    topScrollbar.addEventListener('scroll', handleTopScroll);

    return () => {
      container.removeEventListener('scroll', handleMainScroll);
      topScrollbar.removeEventListener('scroll', handleTopScroll);
    };
  }, [zoom]); // Re-sync when zoom changes

  // Scroll to selected mismatch
  useEffect(() => {
    if (selectedMismatch && containerRef.current && zoom > 0) {
      const bbox = selectedMismatch.domElement.boundingBox;
      containerRef.current.scrollTo({
        top: bbox.y * zoom - 100,
        left: Math.max(0, bbox.x * zoom - 100),
        behavior: 'smooth',
      });
    }
  }, [selectedMismatch, zoom]);

  // Auto-align: calculate offset and scale based on matched elements
  const handleAutoAlign = useCallback(() => {
    if (mismatches.length === 0) return;

    // Calculate average offset between Figma positions and DOM positions
    let totalOffsetX = 0;
    let totalOffsetY = 0;
    let count = 0;

    for (const mismatch of mismatches) {
      const figmaLayout = mismatch.figmaElement.layout;
      const domBbox = mismatch.domElement.boundingBox;

      // The offset is: where DOM element is - where Figma element is (scaled)
      // Account for the current scale when calculating offset
      const scaledFigmaX = figmaLayout.x * overlayScale;
      const scaledFigmaY = figmaLayout.y * overlayScale;
      totalOffsetX += domBbox.x - scaledFigmaX;
      totalOffsetY += domBbox.y - scaledFigmaY;
      count++;
    }

    if (count > 0) {
      const avgOffsetX = Math.round(totalOffsetX / count);
      const avgOffsetY = Math.round(totalOffsetY / count);
      console.log(`[Auto-align] Calculated offset: x=${avgOffsetX}, y=${avgOffsetY} (from ${count} mismatches)`);
      onOffsetChange({ x: avgOffsetX, y: avgOffsetY });
    }
  }, [mismatches, onOffsetChange, overlayScale]);

  // Debug: Log overlay position when it changes
  useEffect(() => {
    console.log(`[ScreenshotViewer] Overlay offset: x=${overlayOffset.x}, y=${overlayOffset.y}, scale=${overlayScale}`);
  }, [overlayOffset, overlayScale]);

  return (
    <div className="screenshot-panel-wrapper">
      {/* Top horizontal scrollbar */}
      <div 
        className="screenshot-top-scrollbar"
        ref={topScrollbarRef}
      >
        <div 
          className="screenshot-scrollbar-content"
          style={{
            width: imageSize.naturalWidth ? `${Math.ceil(imageSize.naturalWidth * zoom)}px` : '100%',
            height: '1px',
          }}
        />
      </div>

      <div 
        className="screenshot-panel" 
        ref={containerRef}
      >
        <div className="screenshot-controls">
        <button
          onClick={() => setZoom((z) => Math.max(0.25, z - 0.1))}
          className="zoom-btn"
          title="Zoom Out"
        >
          −
        </button>
        <span className="zoom-level">{Math.round(zoom * 100)}%</span>
        <button
          onClick={() => setZoom((z) => Math.min(3, z + 0.1))}
          className="zoom-btn"
          title="Zoom In"
        >
          +
        </button>
        <button
          onClick={() => setZoom(1)}
          className="zoom-btn"
          title="Reset Zoom"
        >
          Reset
        </button>

        {figmaScreenshotUrl && (
          <div className="figma-overlay-controls">
            <span className="control-divider">|</span>
            <label className="opacity-label">
              Opacity:
              <input
                type="range"
                min="0"
                max="100"
                value={figmaOverlayOpacity}
                onChange={(e) => onOpacityChange(Number(e.target.value))}
                className="opacity-slider"
              />
              <span className="opacity-value">{figmaOverlayOpacity}%</span>
            </label>

            <span className="control-divider">|</span>
            <label className="opacity-label">
              Scale:
              <button
                type="button"
                onClick={() => onScaleChange(Math.max(0.1, overlayScale - 0.05))}
                className="zoom-btn"
                title="Decrease Scale"
              >
                −
              </button>
              <span className="zoom-level" style={{ minWidth: '50px' }}>
                {Math.round(overlayScale * 100)}%
              </span>
              <button
                type="button"
                onClick={() => onScaleChange(Math.min(2, overlayScale + 0.05))}
                className="zoom-btn"
                title="Increase Scale"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => onScaleChange(1)}
                className="zoom-btn"
                title="Reset Scale to 100%"
              >
                Reset
              </button>
            </label>

            <span className="control-divider">|</span>
            <div className="offset-controls">
              <label className="offset-label">
                X:
                <input
                  type="number"
                  value={overlayOffset.x}
                  onChange={(e) => onOffsetChange({ ...overlayOffset, x: Number(e.target.value) })}
                  className="offset-input"
                />
              </label>
              <label className="offset-label">
                Y:
                <input
                  type="number"
                  value={overlayOffset.y}
                  onChange={(e) => onOffsetChange({ ...overlayOffset, y: Number(e.target.value) })}
                  className="offset-input"
                />
              </label>
              <button
                onClick={handleAutoAlign}
                className="zoom-btn auto-align-btn"
                title="Auto-align overlay based on matched elements"
              >
                Auto-align
              </button>
              <button
                onClick={() => onOffsetChange({ x: 0, y: 0 })}
                className="zoom-btn"
                title="Reset offset to 0,0"
              >
                Reset
              </button>
            </div>
          </div>
        )}
      </div>
      <div 
        className="screenshot-container" 
        style={{ 
          width: imageSize.naturalWidth ? `${Math.ceil(imageSize.naturalWidth * zoom)}px` : '100%',
          height: imageSize.naturalHeight ? `${Math.ceil(imageSize.naturalHeight * zoom)}px` : 'auto',
          display: 'block',
          minWidth: imageSize.naturalWidth ? `${Math.ceil(imageSize.naturalWidth * zoom)}px` : '100%',
        }}
      >
        <img
          ref={imageRef}
          src={screenshotUrl}
          alt="Website Screenshot"
          onLoad={handleImageLoad}
          style={{
            width: imageSize.naturalWidth ? `${imageSize.naturalWidth * zoom}px` : 'auto',
            height: imageSize.naturalHeight ? `${imageSize.naturalHeight * zoom}px` : 'auto',
            display: 'block',
          }}
        />

        {/* Figma design overlay */}
        {figmaScreenshotUrl && figmaOverlayOpacity > 0 && imageSize.naturalWidth > 0 && (
          <img
            ref={figmaImageRef}
            src={figmaScreenshotUrl}
            alt="Figma Design Overlay"
            className="figma-overlay-image"
            onLoad={handleFigmaImageLoad}
            style={{
              left: `${overlayOffset.x * zoom}px`,
              top: `${overlayOffset.y * zoom}px`,
              opacity: figmaOverlayOpacity / 100,
              // Apply user-defined scale, then match website screenshot size, then apply zoom
              width: `${imageSize.naturalWidth * overlayScale * zoom}px`,
              height: `${imageSize.naturalHeight * overlayScale * zoom}px`,
              objectFit: 'contain', // Ensure image fits within the dimensions
              objectPosition: 'top left', // Align to top-left corner
            }}
          />
        )}

        {/* Overlay highlights for all mismatches */}
        {imageSize.naturalWidth > 0 &&
          mismatches.map((mismatch) => {
            const bbox = mismatch.domElement.boundingBox;
            const isSelected = selectedMismatch?.id === mismatch.id;

            return (
              <div
                key={mismatch.id}
                className={`highlight-overlay ${isSelected ? 'selected' : 'default'}`}
                style={{
                  left: bbox.x * zoom,
                  top: bbox.y * zoom,
                  width: bbox.width * zoom,
                  height: bbox.height * zoom,
                }}
              />
            );
          })}

        {/* Tooltip for selected mismatch */}
        {selectedMismatch && imageSize.naturalWidth > 0 && (
          <div
            className="mismatch-tooltip"
            style={{
              left: Math.min(
                selectedMismatch.domElement.boundingBox.x * zoom,
                (imageSize.naturalWidth * zoom) - 320
              ),
              top:
                (selectedMismatch.domElement.boundingBox.y +
                  selectedMismatch.domElement.boundingBox.height) *
                  zoom +
                8,
            }}
          >
            <strong>
              {selectedMismatch.figmaElement.content.substring(0, 50)}
              {selectedMismatch.figmaElement.content.length > 50 ? '...' : ''}
            </strong>
            <ul>
              {selectedMismatch.issues.map((issue, idx) => (
                <li key={idx}>
                  <strong>{issue.type}:</strong> {issue.figmaValue} vs{' '}
                  {issue.codeValue}
                </li>
              ))}
            </ul>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
