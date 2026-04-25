import './HistoryPanel.css';

export default function HistoryPanel({ history, onSelect }) {
  if (history.length === 0) return null;

  const formatTime = (ts) => {
    if (!ts) return '';
    const d = new Date(ts);
    return d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="history-panel glass-card animate-fade-in-up" id="history-panel">
      <div className="history-header">
        <h3 className="history-title">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="history-icon">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12,6 12,12 16,14" />
          </svg>
          Historique des analyses
        </h3>
        <span className="history-count">{history.length}</span>
      </div>
      <div className="history-list">
        {history.map((item, i) => (
          <button
            key={i}
            className={`history-item ${item.is_anomaly ? 'anomaly' : 'normal'}`}
            onClick={() => onSelect(item)}
            id={`history-item-${i}`}
          >
            <div className="history-thumb">
              <img src={item.preview} alt="" />
              <div className={`history-status-dot ${item.is_anomaly ? 'anomaly' : 'normal'}`} />
            </div>
            <div className="history-info">
              <span className="history-filename">{item.filename}</span>
              <span className="history-label-badge">
                {item.is_anomaly ? '☁️ Anomalie' : '✅ Normal'}
              </span>
            </div>
            <div className="history-meta">
              <span className="history-score">{item.error_score.toFixed(5)}</span>
              {item.timestamp && (
                <span className="history-time">{formatTime(item.timestamp)}</span>
              )}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
