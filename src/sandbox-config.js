// Configuration envoyée au jeu depuis la sandbox.
// Ajouter ici les nouveaux paramètres lorsqu'ils sont réellement implantés.
export const DEFAULT_SANDBOX_CONFIG = {
  scopes: ['metropole', 'drom', 'com', 'other'],
  quantity: 109,
  customQuantity: 109,
  randomOrder: true,
  regionBoundaries: false,
  hintsEnabled: true
}

export function readSandboxConfig() {
  try {
    const saved = sessionStorage.getItem('geoquiz-sandbox-config')
    return saved ? { ...DEFAULT_SANDBOX_CONFIG, ...JSON.parse(saved) } : { ...DEFAULT_SANDBOX_CONFIG }
  } catch {
    return { ...DEFAULT_SANDBOX_CONFIG }
  }
}

export function saveSandboxConfig(config) {
  sessionStorage.setItem('geoquiz-sandbox-config', JSON.stringify(config))
}
