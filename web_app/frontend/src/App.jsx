import { useState, useCallback, useEffect } from 'react';
import './App.css';
import Header from './components/Header';
import DropZone from './components/DropZone';
import ResultCard from './components/ResultCard';
import HistoryPanel from './components/HistoryPanel';
import PolicySelector, { POLICY_META } from './components/PolicySelector';
import { predictImage, fetchConfig, setPolicy } from './utils/api';

export default function App() {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState(null);
  const [history, setHistory] = useState([]);
  const [config, setConfig] = useState(null);
  const [policyLoading, setPolicyLoading] = useState(false);

  // Fetch config on mount
  useEffect(() => {
    fetchConfig()
      .then(setConfig)
      .catch(() => setConfig(null));
  }, []);

  const handlePolicyChange = useCallback(async (policyKey) => {
    setPolicyLoading(true);
    try {
      const updatedConfig = await setPolicy(policyKey);
      setConfig(updatedConfig);
    } catch (err) {
      console.error('Failed to change policy:', err);
    } finally {
      setPolicyLoading(false);
    }
  }, []);

  const handleFileSelected = useCallback(async (file) => {
    setLoading(true);
    setError(null);
    setResult(null);

    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);

    try {
      const data = await predictImage(file);
      setResult(data);

      // Refresh config to stay in sync
      fetchConfig().then(setConfig).catch(() => {});

      // Add to history
      setHistory((prev) => [
        {
          filename: file.name,
          preview: objectUrl,
          is_anomaly: data.is_anomaly,
          error_score: data.error_score,
          result: data,
          timestamp: Date.now(),
        },
        ...prev,
      ].slice(0, 20));
    } catch (err) {
      setError(err.message || 'Erreur inconnue');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleHistorySelect = useCallback((item) => {
    setPreview(item.preview);
    setResult(item.result);
    setError(null);
  }, []);

  return (
    <div className="app">
      <Header config={config} />

      <main className="main-content">
        <div className="container">
          {/* Policy selector */}
          {config && (
            <section className="policy-section animate-fade-in-up stagger-1" id="policy-section">
              <PolicySelector
                config={config}
                activePolicy={config.active_policy}
                onPolicyChange={handlePolicyChange}
                disabled={policyLoading || loading}
              />
            </section>
          )}

          {/* Upload section */}
          <section className="upload-section animate-fade-in-up stagger-2" id="upload-section">
            <DropZone onFileSelected={handleFileSelected} disabled={loading} />

            {/* Loading indicator */}
            {loading && (
              <div className="loading-bar animate-fade-in">
                <div className="loading-bar-inner">
                  <div className="loading-spinner" />
                  <div className="loading-text-group">
                    <span className="loading-text">Analyse en cours</span>
                    <span className="loading-subtext">Reconstruction et calcul de l'erreur MSE…</span>
                  </div>
                </div>
                <div className="loading-progress" />
              </div>
            )}

            {/* Error */}
            {error && (
              <div className="error-banner animate-fade-in-scale" id="error-banner">
                <div className="error-icon-wrapper">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="error-icon">
                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                    <line x1="12" y1="9" x2="12" y2="13" />
                    <line x1="12" y1="17" x2="12.01" y2="17" />
                  </svg>
                </div>
                <div className="error-body">
                  <p className="error-title">Échec de l'analyse</p>
                  <p className="error-message">{error}</p>
                  <p className="error-hint">
                    {error.toLowerCase().includes('model') || error.toLowerCase().includes('modèle')
                      ? 'Vérifiez que le modèle est bien chargé sur le serveur.'
                      : error.toLowerCase().includes('fetch') || error.toLowerCase().includes('network')
                      ? 'Le serveur Flask est peut-être arrêté. Vérifiez qu\'il tourne sur le port 5000.'
                      : 'Réessayez avec une autre image ou vérifiez la console du serveur.'}
                  </p>
                </div>
                <button className="error-dismiss" onClick={() => setError(null)} title="Fermer">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                    <line x1="18" y1="6" x2="6" y2="18" strokeLinecap="round" />
                    <line x1="6" y1="6" x2="18" y2="18" strokeLinecap="round" />
                  </svg>
                </button>
              </div>
            )}
          </section>

          {/* Results */}
          {result && (
            <section className="results-section" id="results-section">
              <ResultCard result={result} originalPreview={preview} />
            </section>
          )}

          {/* History */}
          <HistoryPanel history={history} onSelect={handleHistorySelect} />
        </div>
      </main>

      <footer className="app-footer">
        <div className="footer-content">
          <div className="footer-badge">
            <span className="footer-dot" />
            Auto-encodeur convolutif
          </div>
          <span className="footer-sep">·</span>
          <span>Optimisé par Optuna</span>
          <span className="footer-sep">·</span>
          <span>TensorFlow / Keras</span>
        </div>
      </footer>
    </div>
  );
}
