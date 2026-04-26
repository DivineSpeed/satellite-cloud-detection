const API_BASE = 'http://localhost:5000';

/**
 * Fetches backend configuration (thresholds, policies, img_size).
 */
export async function fetchConfig() {
  const res = await fetch(`${API_BASE}/config`);
  if (!res.ok) throw new Error(`Erreur config: ${res.status}`);
  return res.json();
}

/**
 * Checks if the backend is reachable and returns health info.
 */
export async function checkHealth() {
  try {
    const res = await fetch(`${API_BASE}/health`, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

/**
 * Sends an image to the /predict endpoint.
 * @param {File} file - The image file to analyze.
 * @param {string} [policy] - Optional policy override to use.
 * @returns {Promise<Object>} The prediction result.
 */
export async function predictImage(file, policy) {
  const formData = new FormData();
  formData.append('image', file);

  const url = new URL(`${API_BASE}/predict`);
  if (policy) url.searchParams.set('policy', policy);

  const res = await fetch(url, {
    method: 'POST',
    body: formData,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
    throw new Error(err.error || `Erreur serveur: ${res.status}`);
  }

  return res.json();
}

/**
 * Sets the active threshold policy on the backend.
 * @param {string} policy - The policy key ('p95' or 'optimal').
 * @returns {Promise<Object>} Updated config.
 */
export async function setPolicy(policy) {
  const res = await fetch(`${API_BASE}/config/policy`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ policy }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
    throw new Error(err.error || `Erreur serveur: ${res.status}`);
  }

  return res.json();
}
