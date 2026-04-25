import './PolicySelector.css';

// Hardcoded policy metadata — avoids encoding issues in the JSON config
const POLICY_META = {
  calibre: {
    label: 'Calibré (Précis)',
    description: 'Seuil optimisé par calibration — moins de faux positifs',
    thresholdKey: 'threshold_calibre',
  },
  p95: {
    label: 'P95 (Sensible)',
    description: 'Percentile 95 — détecte plus d\'anomalies subtiles',
    thresholdKey: 'threshold_p95',
  },
};

export default function PolicySelector({ config, activePolicy, onPolicyChange, disabled }) {
  if (!config) return null;

  return (
    <div className="policy-selector glass-card" id="policy-selector">
      <div className="policy-header">
        <div className="policy-header-left">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="policy-icon">
            <path d="M12 20h9" />
            <path d="M16.376 3.622a1 1 0 0 1 3.002 3.002L7.368 18.635a2 2 0 0 1-.855.506l-2.872.838a.5.5 0 0 1-.62-.62l.838-2.872a2 2 0 0 1 .506-.854z" />
          </svg>
          <div>
            <h3 className="policy-title">Politique de seuil</h3>
            <p className="policy-subtitle">Choisissez la sensibilité de détection</p>
          </div>
        </div>
      </div>

      <div className="policy-options">
        {Object.entries(POLICY_META).map(([key, meta]) => {
          const isActive = key === activePolicy;
          const thresholdValue = config[meta.thresholdKey];

          return (
            <button
              key={key}
              className={`policy-option ${isActive ? 'active' : ''}`}
              onClick={() => !isActive && !disabled && onPolicyChange(key)}
              disabled={disabled}
              id={`policy-${key}`}
            >
              <div className="policy-option-radio">
                <div className="policy-radio-outer">
                  {isActive && <div className="policy-radio-inner" />}
                </div>
              </div>
              <div className="policy-option-content">
                <div className="policy-option-header">
                  <span className="policy-option-label">{meta.label}</span>
                  {thresholdValue != null && (
                    <span className="policy-option-value">{thresholdValue.toFixed(6)}</span>
                  )}
                </div>
                <p className="policy-option-desc">{meta.description}</p>
              </div>
              {isActive && (
                <span className="policy-active-badge">Actif</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export { POLICY_META };
