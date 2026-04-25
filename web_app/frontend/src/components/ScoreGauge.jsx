import './ScoreGauge.css';

export default function ScoreGauge({ score, threshold, isAnomaly, policyLabel }) {
  // Normalize score relative to threshold for the gauge display
  const maxDisplay = threshold * 3;
  const ratio = Math.min(score / maxDisplay, 1);
  const degrees = ratio * 270; // 270° arc

  const circumference = 2 * Math.PI * 54; // r=54
  const arcLength = (270 / 360) * circumference;
  const filledLength = (degrees / 270) * arcLength;
  const thresholdDeg = Math.min((threshold / maxDisplay) * 270, 270);
  const thresholdRad = ((thresholdDeg - 135) * Math.PI) / 180;

  // Threshold marker position on circle (r=54, center 60,60)
  const tx = 60 + 54 * Math.cos(thresholdRad);
  const ty = 60 + 54 * Math.sin(thresholdRad);

  const scoreFormatted = score.toFixed(6);
  const thresholdFormatted = threshold.toFixed(6);
  const multiplier = (score / threshold).toFixed(1);

  // Determine color based on score relative to threshold
  const gaugeColor = isAnomaly ? 'var(--danger)' : 'var(--success)';

  return (
    <div className={`gauge-container ${isAnomaly ? 'anomaly' : 'normal'}`}>
      <div className="gauge-ring-wrapper">
        <svg viewBox="0 0 120 120" className="gauge-svg">
          {/* Background arc */}
          <circle
            cx="60" cy="60" r="54"
            fill="none"
            stroke="rgba(255,255,255,0.05)"
            strokeWidth="7"
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeDashoffset={0}
            strokeLinecap="round"
            transform="rotate(135 60 60)"
          />
          {/* Filled arc */}
          <circle
            cx="60" cy="60" r="54"
            fill="none"
            stroke={gaugeColor}
            strokeWidth="7"
            strokeDasharray={`${filledLength} ${circumference}`}
            strokeDashoffset={0}
            strokeLinecap="round"
            transform="rotate(135 60 60)"
            className="gauge-fill"
            style={{ filter: `drop-shadow(0 0 8px ${gaugeColor})` }}
          />
          {/* Threshold marker */}
          <circle
            cx={tx} cy={ty} r="4.5"
            fill="var(--warning)"
            className="gauge-threshold-dot"
          />
          <circle
            cx={tx} cy={ty} r="7"
            fill="none"
            stroke="var(--warning)"
            strokeWidth="1.5"
            opacity="0.3"
            className="gauge-threshold-ring"
          />
        </svg>
        <div className="gauge-center">
          <span className="gauge-value">{multiplier}×</span>
          <span className="gauge-label-small">du seuil</span>
        </div>
      </div>

      <div className="gauge-details">
        <div className="gauge-row">
          <span className="gauge-detail-label">Score d'erreur</span>
          <span className={`gauge-detail-value ${isAnomaly ? 'danger' : 'success'}`}>
            {scoreFormatted}
          </span>
        </div>
        <div className="gauge-divider" />
        <div className="gauge-row">
          <span className="gauge-detail-label">Seuil actif</span>
          <span className="gauge-detail-value gauge-threshold-val">{thresholdFormatted}</span>
        </div>
        {policyLabel && (
          <>
            <div className="gauge-divider" />
            <div className="gauge-row">
              <span className="gauge-detail-label">Politique</span>
              <span className="gauge-detail-value gauge-policy-val">{policyLabel}</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
