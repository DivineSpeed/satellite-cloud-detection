import { useState, useEffect } from 'react';
import './Header.css';
import { checkHealth } from '../utils/api';

export default function Header({ config }) {
  const [health, setHealth] = useState(null);

  useEffect(() => {
    checkHealth().then(setHealth);
    const interval = setInterval(() => checkHealth().then(setHealth), 10000);
    return () => clearInterval(interval);
  }, []);

  const online = health && health.status === 'ok';
  const modelLoaded = health?.model_loaded;

  return (
    <header className="header">
      <div className="header-glow" />
      <div className="header-content">
        <div className="header-left">
          <div className="header-icon">
            <span className="header-emoji">🛰️</span>
          </div>
          <div>
            <h1 className="header-title">
              Détection d'Anomalies <span className="gradient-text">Satellitaires</span>
            </h1>
            <p className="header-subtitle">
              Identification de couverture nuageuse · Auto-encodeur convolutif · Optuna
            </p>
          </div>
        </div>
        <div className="header-right">
          <div className="header-badges">
            {modelLoaded !== undefined && (
              <div className={`status-badge ${modelLoaded ? 'online' : 'offline'}`} title={modelLoaded ? 'Le modèle Keras est chargé et prêt' : 'Le modèle n\'a pas pu être chargé'}>
                <span className="status-dot" />
                <span className="status-text">
                  {modelLoaded ? 'Modèle prêt' : 'Modèle absent'}
                </span>
              </div>
            )}
            <div
              className={`status-badge ${health === null ? 'checking' : online ? 'online' : 'offline'}`}
              title={health === null ? 'Vérification de la connexion au serveur Flask…' : online ? 'Le serveur Flask répond correctement' : 'Impossible de joindre le serveur Flask sur le port 5000'}
            >
              <span className="status-dot" />
              <span className="status-text">
                {health === null ? 'Connexion…' : online ? 'API en ligne' : 'API hors ligne'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
