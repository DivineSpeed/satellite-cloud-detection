import { useRef, useState, useCallback } from 'react';
import './DropZone.css';

export default function DropZone({ onFileSelected, disabled }) {
  const [dragOver, setDragOver] = useState(false);
  const [preview, setPreview] = useState(null);
  const inputRef = useRef(null);

  const handleFile = useCallback((file) => {
    if (!file || !file.type.startsWith('image/')) return;
    setPreview(URL.createObjectURL(file));
    onFileSelected(file);
  }, [onFileSelected]);

  const onDrop = useCallback((e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer?.files?.[0];
    handleFile(file);
  }, [handleFile]);

  const onDragOver = useCallback((e) => {
    e.preventDefault();
    setDragOver(true);
  }, []);

  const onDragLeave = useCallback(() => {
    setDragOver(false);
  }, []);

  const onClick = () => {
    if (!disabled) inputRef.current?.click();
  };

  const onInputChange = (e) => {
    const file = e.target.files?.[0];
    handleFile(file);
    e.target.value = '';
  };

  const reset = (e) => {
    e.stopPropagation();
    setPreview(null);
  };

  return (
    <div className="dropzone-wrapper">
      <div
        className={`dropzone glass-card ${dragOver ? 'drag-over' : ''} ${disabled ? 'disabled' : ''} ${preview ? 'has-preview' : ''}`}
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onClick={onClick}
        role="button"
        tabIndex={0}
        id="dropzone-upload"
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          onChange={onInputChange}
          className="dropzone-input"
          id="file-input"
        />

        {preview ? (
          <div className="dropzone-preview animate-fade-in">
            <img src={preview} alt="Aperçu de l'image" className="preview-image" />
            <div className="preview-overlay">
              <div className="preview-info">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="preview-check-icon">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" strokeLinecap="round" strokeLinejoin="round" />
                  <polyline points="22 4 12 14.01 9 11.01" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <span className="preview-label">Image chargée</span>
              </div>
              <button className="preview-change-btn" onClick={reset}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                  <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M3 3v5h5" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M16 21h5v-5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Changer
              </button>
            </div>
          </div>
        ) : (
          <div className="dropzone-content">
            <div className="dropzone-icon-ring">
              <svg className="dropzone-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17,8 12,3 7,8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
            </div>
            <p className="dropzone-title">
              {dragOver ? 'Déposez l\'image ici' : 'Glissez une image satellitaire'}
            </p>
            <p className="dropzone-hint">
              ou <span className="dropzone-link">cliquez pour parcourir</span>
            </p>
            <div className="dropzone-formats">
              <span className="format-badge">JPG</span>
              <span className="format-badge">PNG</span>
              <span className="format-badge">WEBP</span>
              <span className="format-sep">•</span>
              <span>Max 5 MB</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
