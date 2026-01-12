export default function LoadingOverlay() {
  return (
    <div className="loading-overlay">
      <div className="loading-card">
        <div className="spinner" />
        <p>Running audit...</p>
        <p style={{ marginTop: '0.5rem', fontSize: '0.75rem' }}>
          This may take a moment
        </p>
      </div>
    </div>
  );
}
