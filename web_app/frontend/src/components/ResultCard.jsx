import './ResultCard.css';
import ScoreGauge from './ScoreGauge';
import { POLICY_META } from './PolicySelector';

export default function ResultCard({ result, originalPreview }) {
  if (!result) return null;

  const {
    is_anomaly,
    label,
    error_score,
    active_threshold,
    active_policy,
    reconstruction_png_base64,
    heatmap_png_base64,
  } = result;

  const policyLabel = POLICY_META[active_policy]?.label || active_policy;

  return (
    <div className="result-card animate-fade-in-up">
      {/* Verdict banner */}
      <div className={`verdict-banner ${is_anomaly ? 'anomaly' : 'normal'}`}>
        <div className="verdict-glow" />
        <div className="verdict-content">
          <span className="verdict-icon">{is_anomaly ? '☁️' : '✅'}</span>
          <div className="verdict-text-group">
            <span className="verdict-text">{label}</span>
            {policyLabel && (
              <span className="verdict-policy">Politique : {policyLabel}</span>
            )}
          </div>
        </div>
      </div>

      <div className="result-body">
        {/* Images grid */}
        <div className="images-section">
          <h3 className="section-title">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="16" height="16" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <circle cx="8.5" cy="8.5" r="1.5" />
              <path d="m21 15-5-5L5 21" />
            </svg>
            Comparaison visuelle
          </h3>
          <div className="images-grid">
            <div className="image-panel animate-fade-in-scale stagger-1">
              <div className="image-wrapper">
                <img src={originalPreview} alt="Image originale" />
              </div>
              <span className="image-label">Original</span>
            </div>
            <div className="image-panel animate-fade-in-scale stagger-2">
              <div className="image-wrapper">
                <img
                  src={`data:image/png;base64,${reconstruction_png_base64}`}
                  alt="Reconstruction"
                />
              </div>
              <span className="image-label">Reconstruction</span>
            </div>
            <div className="image-panel animate-fade-in-scale stagger-3">
              <div className={`image-wrapper heatmap ${is_anomaly ? 'anomaly' : ''}`}>
                <img
                  src={`data:image/png;base64,${heatmap_png_base64}`}
                  alt="Carte de chaleur"
                />
              </div>
              <span className="image-label">Carte de chaleur</span>
            </div>
          </div>
        </div>

        {/* Score gauge */}
        <div className="score-section glass-card">
          <h3 className="section-title">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="16" height="16" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 20V10" />
              <path d="M18 20V4" />
              <path d="M6 20v-4" />
            </svg>
            Score de détection
          </h3>
          <ScoreGauge
            score={error_score}
            threshold={active_threshold}
            isAnomaly={is_anomaly}
            policyLabel={policyLabel}
          />
        </div>
      </div>
    </div>
  );
}
