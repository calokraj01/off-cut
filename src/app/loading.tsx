export default function Loading() {
  return (
    <div className="container page" aria-busy="true" aria-label="Loading">
      <div className="skeleton" style={{ height: 48, width: "40%", marginBottom: 24 }} />
      <div className="material-grid">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="skeleton" style={{ height: 300 }} />
        ))}
      </div>
    </div>
  );
}
