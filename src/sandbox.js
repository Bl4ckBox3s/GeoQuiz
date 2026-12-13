import './sandbox.css'
import { DEFAULT_SANDBOX_CONFIG, saveSandboxConfig } from './sandbox-config.js'

const app = document.querySelector('#sandbox-app')
const state = {
  ...DEFAULT_SANDBOX_CONFIG,
  scopes: [...DEFAULT_SANDBOX_CONFIG.scopes]
}

const scopeOptions = [
  ['metropole', 'Métropole', 'Départements métropolitains'],
  ['drom', 'DROM', 'Guadeloupe, Martinique, Guyane, La Réunion, Mayotte'],
  ['com', 'COM', 'Collectivités d’outre-mer'],
  ['other', 'Autres territoires', 'TAAF, Nouvelle-Calédonie, Clipperton']
]

app.innerHTML = `
  <main class="sandbox-shell">
    <header class="sandbox-header">
      <a class="sandbox-brand" href="/" aria-label="Retour à GeoQuiz">
        <span class="brand-globe">🌍</span><span>GEOQUIZ</span>
      </a>
      <a class="back-link" href="/">Retour au jeu ↗</a>
    </header>

    <section class="intro-row">
      <div class="intro-copy">
        <p class="eyebrow">ENVIRONNEMENT DE DÉVELOPPEMENT</p>
        <h1>Sandbox</h1>
        <p>Configure rapidement une partie sans modifier le code du jeu.</p>
      </div>
      <aside class="launch-panel">
        <div class="launch-copy">
          <p class="eyebrow">PRÊT À TESTER</p>
          <h2>Ta prochaine partie</h2>
          <p id="summary">France entière · 109 territoires · ordre aléatoire</p>
        </div>
        <div class="launch-actions">
          <button class="launch-button" type="submit" form="sandbox-form">Lancer <span>→</span></button>
          <button class="reset-button" type="button" id="reset-config">Réinitialiser</button>
        </div>
      </aside>
    </section>

    <form class="config-grid" id="sandbox-form">
      <section class="panel territories-panel">
        <div class="panel-heading">
          <span class="step">01</span>
          <div><h2>Choix des territoires</h2><p>Tu peux cocher plusieurs zones en même temps.</p></div>
        </div>
        <div class="scope-list">
          ${scopeOptions.map(([value, label, description]) => `
            <label class="scope-option">
              <input type="checkbox" name="scopes" value="${value}" ${state.scopes.includes(value) ? 'checked' : ''}>
              <span class="checkmark" aria-hidden="true"></span>
              <span class="scope-copy"><strong>${label}</strong><small>${description}</small></span>
            </label>
          `).join('')}
        </div>
        <div class="scope-footer">
          <button type="button" class="text-button" id="select-all">Tout sélectionner</button>
          <button type="button" class="text-button" id="select-none">Tout décocher</button>
        </div>
      </section>

      <section class="panel quantity-panel">
        <div class="panel-heading">
          <span class="step">02</span>
          <div><h2>Nombre de territoires</h2><p>Ajuste le curseur ou saisis directement une valeur.</p></div>
        </div>
        <div class="quantity-value"><strong id="quantity-display">109</strong><span>territoires à tester</span></div>
        <input class="range-input" id="quantity-range" type="range" min="1" max="109" value="109">
        <div class="range-labels"><span>1</span><span>109 — maximum actuel</span></div>
        <label class="field-label" for="custom-quantity">Ou saisir un nombre</label>
        <input class="number-input" id="custom-quantity" type="number" min="1" max="109" value="109" inputmode="numeric">
        <p class="field-help">Si la zone choisie contient moins de territoires, le nombre sera automatiquement limité.</p>
      </section>

      <section class="panel">
        <div class="panel-heading">
          <span class="step">03</span>
          <div><h2>Déroulement</h2><p>Options de la partie.</p></div>
        </div>
        <label class="switch-row">
          <span><strong>Ordre aléatoire</strong><small>Mélange les territoires avant le début.</small></span>
          <input type="checkbox" id="random-order" checked><i></i>
        </label>
        <label class="switch-row">
          <span><strong>Indices</strong><small>Active le bouton d’indice pendant la partie.</small></span>
          <input type="checkbox" id="hints-enabled" checked><i></i>
        </label>
        <div class="info-note">Les bonnes réponses restent conservées pendant la partie.</div>
      </section>

      <section class="panel">
        <div class="panel-heading">
          <span class="step">04</span>
          <div><h2>Affichage de la carte</h2><p>Réglages visuels.</p></div>
        </div>
        <label class="switch-row">
          <span><strong>Frontières des régions</strong><small>Affiche les limites régionales lorsqu’elles sont disponibles.</small></span>
          <input type="checkbox" id="region-borders"><i></i>
        </label>
        <div class="info-note">Les vues Métropole, Outre-mer Ouest et Outre-mer Est restent accessibles dans la partie.</div>
      </section>
    </form>
    <p class="footer-note">La sandbox prépare les paramètres puis ouvre le jeu GeoQuiz en mode test. Les options restent ajoutées manuellement.</p>
  </main>
`

const form = document.querySelector('#sandbox-form')
const quantityRange = document.querySelector('#quantity-range')
const quantityCustom = document.querySelector('#custom-quantity')

function readForm(source = 'form') {
  state.scopes = [...form.querySelectorAll('input[name="scopes"]:checked')].map(input => input.value)
  if (source === 'range') quantityCustom.value = quantityRange.value
  else quantityRange.value = quantityCustom.value
  const requested = Math.max(1, Math.min(109, Number(quantityCustom.value) || 1))
  state.quantity = requested
  state.customQuantity = requested
  state.randomOrder = document.querySelector('#random-order').checked
  state.hintsEnabled = document.querySelector('#hints-enabled').checked
  state.regionBoundaries = document.querySelector('#region-borders').checked
  document.querySelector('#quantity-display').textContent = requested
  updateSummary()
}

function updateSummary() {
  const labels = Object.fromEntries(scopeOptions.map(([value, label]) => [value, label]))
  const selected = state.scopes.map(scope => labels[scope]).filter(Boolean)
  const zoneLabel = selected.length === 4 ? 'France entière'
    : selected.length ? selected.join(' + ') : 'Aucun territoire'
  const orderLabel = state.randomOrder ? 'ordre aléatoire' : 'ordre des données'
  document.querySelector('#summary').textContent =
    `${zoneLabel} · ${state.quantity} territoire${state.quantity > 1 ? 's' : ''} · ${orderLabel}`
}

form.addEventListener('change', () => readForm())
quantityRange.addEventListener('input', () => readForm('range'))
quantityCustom.addEventListener('input', () => readForm('number'))

document.querySelector('#select-all').addEventListener('click', () => {
  form.querySelectorAll('input[name="scopes"]').forEach(input => input.checked = true)
  readForm()
})
document.querySelector('#select-none').addEventListener('click', () => {
  form.querySelectorAll('input[name="scopes"]').forEach(input => input.checked = false)
  readForm()
})

document.querySelector('#reset-config').addEventListener('click', () => {
  Object.assign(state, DEFAULT_SANDBOX_CONFIG, { scopes: [...DEFAULT_SANDBOX_CONFIG.scopes] })
  form.reset()
  form.querySelectorAll('input[name="scopes"]').forEach(input => {
    input.checked = DEFAULT_SANDBOX_CONFIG.scopes.includes(input.value)
  })
  quantityRange.value = DEFAULT_SANDBOX_CONFIG.quantity
  quantityCustom.value = DEFAULT_SANDBOX_CONFIG.quantity
  document.querySelector('#random-order').checked = true
  document.querySelector('#hints-enabled').checked = true
  document.querySelector('#region-borders').checked = false
  readForm()
})

form.addEventListener('submit', event => {
  event.preventDefault()
  readForm()
  if (!state.scopes.length) {
    alert('Coche au moins une zone géographique avant de lancer la partie.')
    return
  }
  saveSandboxConfig(state)
  window.location.href = '/?test=1&sandbox=1'
})

readForm()
