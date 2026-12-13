
import './style.css'
import * as d3 from 'd3'

import {
  loadTerritories,
  getDepartments,
  getDROM,
  getCOM,
  getOtherTerritories
} from './data.js'

import { createMap } from './map.js'

// ============================================
// 1. ÉTAT GÉNÉRAL DE L'APPLICATION
// ============================================

const isTestMode = new URLSearchParams(window.location.search).get('test') === '1'

const appState = {
  view: isTestMode ? 'game' : 'home',
  theme: localStorage.getItem('geoquiz-theme') === 'dark'
    ? 'dark'
    : 'light',
  territories: null,
  worldGeoJSON: null,
  game: null
}

function readLaunchConfig() {
  try {
    const raw = sessionStorage.getItem('geoquiz-sandbox-config')
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}
const launchConfig = readLaunchConfig()

const app = document.querySelector('#app')

// ============================================
// 2. STRUCTURE PERMANENTE
// ============================================

app.innerHTML = `
  <header class="topbar">
    <button class="brand" id="brand-home" type="button" title="Retour à l'accueil">
      <span class="brand-icon">🌍</span>
      <span>GEOQUIZ</span>
    </button>

    <div class="header-center" id="header-title">
      ATLAS GÉOGRAPHIQUE
    </div>

    <div class="header-right">
      <button class="header-exit-button" id="exit-game" type="button" aria-label="Quitter la partie" title="Quitter la partie" hidden>✕</button>
      <span class="header-status" id="header-status">
        EXPLORATION
      </span>

      <button
        class="theme-toggle"
        id="theme-toggle"
        type="button"
        aria-label="Activer le mode sombre"
        title="Changer de thème"
      >🌙</button>
    </div>
  </header>

  <main class="layout" id="app-layout">

    <aside class="sidebar">

      <div class="sidebar-title">
        <span>NAVIGATION</span>
        <span class="menu-icon">☰</span>
      </div>

      <nav class="main-navigation">

        <button
          class="nav-button active"
          data-view="home"
          type="button"
        >
          <span class="nav-icon">⌂</span>
          <span>Accueil</span>
        </button>

        <div class="nav-section-label">
          UNIVERS GÉOGRAPHIQUES
        </div>

        <button
          class="nav-button"
          data-view="configuration"
          type="button"
        >
          <span class="nav-icon">🇫🇷</span>
          <span>France</span>
        </button>

        <button
          class="nav-button nav-disabled"
          type="button"
          disabled
        >
          <span class="nav-icon">🌍</span>
          <span>Monde</span>
          <span class="nav-coming">BIENTÔT</span>
        </button>

        <button
          class="nav-button nav-disabled"
          type="button"
          disabled
        >
          <span class="nav-icon">🌐</span>
          <span>Europe</span>
          <span class="nav-coming">BIENTÔT</span>
        </button>

      </nav>

      <div class="sidebar-map-options" id="sidebar-map-options" hidden>
        <div class="nav-section-label">OPTIONS DE CARTE</div>
        <label><input type="checkbox" id="region-borders-toggle"> Frontières des régions</label>
      </div>

      <div class="sidebar-bottom">
        GEOQUIZ · VERSION 0.2
      </div>

    </aside>

    <button
      class="sidebar-toggle"
      id="sidebar-toggle"
      type="button"
      aria-label="Masquer le panneau latéral"
      aria-expanded="true"
      title="Masquer ou afficher le panneau"
    >‹</button>

    <section class="workspace" id="workspace">
      <div id="viewport-content"></div>
    </section>

  </main>
`

// ============================================
// 3. ÉLÉMENTS PRINCIPAUX
// ============================================

const layout = document.querySelector('#app-layout')
const workspace = document.querySelector('#viewport-content')
const sidebarToggle = document.querySelector('#sidebar-toggle')
const themeToggle = document.querySelector('#theme-toggle')
const headerTitle = document.querySelector('#header-title')
const headerStatus = document.querySelector('#header-status')
const brandHome = document.querySelector('#brand-home')

// ============================================
// 4. SIDEBAR
// ============================================

sidebarToggle.addEventListener('click', () => {
  const collapsed = layout.classList.toggle('sidebar-collapsed')

  sidebarToggle.textContent = collapsed ? '›' : '‹'

  sidebarToggle.setAttribute(
    'aria-expanded',
    String(!collapsed)
  )

  sidebarToggle.setAttribute(
    'aria-label',
    collapsed
      ? 'Afficher le panneau latéral'
      : 'Masquer le panneau latéral'
  )
})

// ============================================
// 5. THÈME CLAIR / SOMBRE
// ============================================

function applyTheme(theme) {
  appState.theme = theme

  document.documentElement.dataset.theme = theme

  const isDark = theme === 'dark'

  themeToggle.textContent = isDark ? '☀️' : '🌙'

  themeToggle.setAttribute(
    'aria-label',
    isDark ? 'Activer le mode clair' : 'Activer le mode sombre'
  )

  themeToggle.title = isDark
    ? 'Activer le mode clair'
    : 'Activer le mode sombre'
}

applyTheme(appState.theme)

themeToggle.addEventListener('click', () => {
  const newTheme = appState.theme === 'dark'
    ? 'light'
    : 'dark'

  applyTheme(newTheme)

  localStorage.setItem('geoquiz-theme', newTheme)
})

// ============================================
// 6. OUTILS GÉOGRAPHIQUES
// ============================================

function correctWorldOrientation(feature) {
  const geometry = feature.geometry

  if (!geometry) return feature

  const reverseRings = rings =>
    rings.map(ring => [...ring].reverse())

  if (geometry.type === 'Polygon') {
    geometry.coordinates = reverseRings(geometry.coordinates)
  }

  if (geometry.type === 'MultiPolygon') {
    geometry.coordinates = geometry.coordinates.map(
      polygon => reverseRings(polygon)
    )
  }

  return feature
}

function shuffleArray(array) {
  const shuffled = [...array]

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))

    ;[shuffled[i], shuffled[j]] = [
      shuffled[j],
      shuffled[i]
    ]
  }

  return shuffled
}

function collection(features) {
  return {
    type: 'FeatureCollection',
    features
  }
}

// ============================================
// 7. CHARGEMENT DES DONNÉES
// ============================================

async function loadApplicationData() {
  try {
    const territories = await loadTerritories()

    const worldResponse = await fetch(
      '/data/world/world_map_units_simplified_5%.geojson'
    )

    if (!worldResponse.ok) {
      throw new Error('Impossible de charger la carte mondiale')
    }

    const worldGeoJSON = await worldResponse.json()

    worldGeoJSON.features.forEach(correctWorldOrientation)

    appState.territories = territories
    appState.worldGeoJSON = worldGeoJSON

    console.log('GeoQuiz — Données chargées')
    console.log('Territoires français :', territories.features.length)
    console.log('Territoires mondiaux :', worldGeoJSON.features.length)

    renderView()

  } catch (error) {
    console.error('Erreur GeoQuiz :', error)

    workspace.innerHTML = `
      <div class="loading-error">
        <h2>Impossible de charger GeoQuiz</h2>
        <p>${error.message}</p>
      </div>
    `
  }
}

// ============================================
// 8. NAVIGATION ENTRE LES VUES
// ============================================

function navigateTo(view) {
  if ((view === 'france' || view === 'configuration') && !appState.territories) return

  if (appState.game && view !== 'game') {
    destroyGame()
  }

  appState.view = view

  renderView()
}

brandHome.addEventListener('click', () => {
  navigateTo('home')
})

document.querySelectorAll('.nav-button[data-view]').forEach(button => {
  button.addEventListener('click', () => {
    navigateTo(button.dataset.view)
  })
})

function updateNavigation() {
  document.querySelectorAll('.nav-button[data-view]').forEach(button => {
    const active =
      button.dataset.view === appState.view ||
      (appState.view === 'france' && button.dataset.view === 'configuration') ||
      (appState.view === 'game' && button.dataset.view === 'configuration')

    button.classList.toggle('active', active)
  })
}

// ============================================
// 9. AFFICHAGE CENTRAL
// ============================================

function renderView() {
  updateNavigation()

  if (appState.view === 'home') {
    renderHome()
    return
  }

  if (appState.view === 'france') {
    renderFranceSelection()
    return
  }

  if (appState.view === 'configuration') {
    renderFranceConfiguration()
    return
  }

  if (appState.view === 'game') {
    renderFranceGame()
  }
}

// ============================================
// 10. ACCUEIL
// ============================================

function renderHome() {
  document.querySelector('#exit-game').hidden = true
  document.querySelector('#sidebar-map-options').hidden = true
  headerTitle.textContent = 'ATLAS GÉOGRAPHIQUE'
  headerStatus.textContent = 'EXPLORATION'

    // Réouvrir la sidebar sur l'accueil
  layout.classList.remove('sidebar-collapsed')
  sidebarToggle.textContent = '‹'
  sidebarToggle.setAttribute('aria-expanded', 'true')
  sidebarToggle.setAttribute('aria-label', 'Masquer le panneau latéral')

  workspace.innerHTML = `
    <section class="home-view">

      <div class="home-map-frame">
        <div class="home-map" id="home-map"></div>
        <div class="home-map-veil"></div>

        <div class="home-intro">
          <span class="eyebrow">BIENVENUE DANS GEOQUIZ</span>

          <h1>Explore le monde.</h1>

          <p>
            Découvre les territoires, entraîne-toi
            et teste tes connaissances géographiques.
          </p>

          <button
            class="primary-button"
            id="home-start"
            type="button"
          >
            Découvrir les jeux <span>→</span>
          </button>
        </div>

        <div class="home-map-caption">
          ATLAS MONDIAL · APERÇU
        </div>
      </div>

    </section>
  `

  const mapContainer = document.querySelector('#home-map')

  createMap(
    mapContainer,
    appState.worldGeoJSON,
    {
      projectionType: 'equalEarth',
      interactive: false,
      zoomable: false,
      featureFill: () => 'var(--map-world-fill)'
    }
  )

  document.querySelector('#home-start').addEventListener('click', () => {
    navigateTo('configuration')
  })
}

// ============================================
// 11. SÉLECTION DU JEU
// ============================================

function renderFranceSelection() {
  document.querySelector('#exit-game').hidden = true
  document.querySelector('#sidebar-map-options').hidden = true
  headerTitle.textContent = 'UNIVERS GÉOGRAPHIQUES'
  headerStatus.textContent = 'FRANCE'

  workspace.innerHTML = `
    <section class="selection-view">

      <div class="selection-heading">
        <span class="eyebrow">CHOISIR UN UNIVERS</span>
        <h1>Où veux-tu jouer ?</h1>
        <p>Sélectionne un territoire pour découvrir ses jeux.</p>
      </div>

      <div class="universe-grid">

        <article class="universe-card selected">
          <div class="universe-visual france-visual">
            <span>🇫🇷</span>
          </div>

          <div class="universe-card-content">
            <span class="eyebrow">UNIVERS DISPONIBLE</span>
            <h2>France</h2>
            <p>
              Départements, régions et territoires ultramarins.
            </p>

            <button
              class="primary-button"
              id="select-france"
              type="button"
            >
              Découvrir <span>→</span>
            </button>
          </div>
        </article>

        <article class="universe-card unavailable">
          <div class="universe-visual world-visual">
            <span>🌍</span>
          </div>

          <div class="universe-card-content">
            <span class="eyebrow">BIENTÔT DISPONIBLE</span>
            <h2>Monde</h2>
            <p>Les pays du monde entier.</p>
          </div>
        </article>

        <article class="universe-card unavailable">
          <div class="universe-visual europe-visual">
            <span>🌐</span>
          </div>

          <div class="universe-card-content">
            <span class="eyebrow">BIENTÔT DISPONIBLE</span>
            <h2>Europe</h2>
            <p>Les pays et régions d'Europe.</p>
          </div>
        </article>

      </div>

    </section>
  `

  document.querySelector('#select-france').addEventListener('click', () => {
    navigateTo('configuration')
  })
}

// ============================================
// 12. CONFIGURATION DU JEU FRANCE
// ============================================

function renderFranceConfiguration() {
  document.querySelector('#exit-game').hidden = true
  document.querySelector('#sidebar-map-options').hidden = true
  headerTitle.textContent = 'CONFIGURATION'
  headerStatus.textContent = 'FRANCE'

  workspace.innerHTML = `
    <section class="configuration-view">

      <div class="configuration-map" id="configuration-map"></div>
      <div class="configuration-veil"></div>

      <div class="configuration-panel">

        <span class="eyebrow">UNIVERS FRANCE</span>
        <h1>Test des territoires</h1>

        <p>
          Retrouve les territoires français sur la carte.
          Les bonnes réponses sont conservées pendant la partie.
        </p>

        <div class="configuration-summary">
          <div>
            <strong>109</strong>
            <span>Territoires</span>
          </div>

          <div>
            <strong>Libre</strong>
            <span>Ordre aléatoire</span>
          </div>
        </div>

        <div class="configuration-options">
          <h3>PARAMÈTRES DE LA PARTIE</h3>

          <label>
            <input type="checkbox" checked disabled />
            Inclure les territoires ultramarins
          </label>

          <label>
            <input type="checkbox" checked disabled />
            Conserver les bonnes réponses
          </label>

          <label>
            <input type="checkbox" checked disabled />
            Autoriser les indices
          </label>
        </div>

        <button
          class="primary-button launch-button"
          id="launch-france"
          type="button"
        >
          Lancer la partie <span>→</span>
        </button>

        <button
          class="text-button"
          id="back-to-universes"
          type="button"
        >
          ← Retour à l'accueil
        </button>

      </div>

    </section>
  `

  createMap(
    document.querySelector('#configuration-map'),
    appState.worldGeoJSON,
    {
      projectionType: 'equalEarth',
      interactive: false,
      zoomable: false,
      featureFill: () => 'var(--map-world-fill)'
    }
  )

  document.querySelector('#launch-france').addEventListener('click', () => {
    navigateTo('game')
  })

  document.querySelector('#back-to-universes').addEventListener('click', () => {
    navigateTo('home')
  })
}

// ============================================
// 13. NETTOYAGE D'UNE PARTIE
// ============================================

function destroyGame() {
  if (!appState.game) return

  const game = appState.game

  if (game.wrongTimer) clearTimeout(game.wrongTimer)
  if (game.hintTimer) clearTimeout(game.hintTimer)
  if (game.clockInterval) clearInterval(game.clockInterval)

  if (game.hintFrame !== null) {
    cancelAnimationFrame(game.hintFrame)
  }

  appState.game = null
}

// ============================================
// 14. JEU FRANCE
// ============================================

function renderFranceGame() {
  headerTitle.textContent = 'TEST DES TERRITOIRES'
  headerStatus.textContent = 'PARTIE EN COURS'
  document.querySelector('#exit-game').hidden = false
  document.querySelector('#sidebar-map-options').hidden = false

    // Replier automatiquement la sidebar pendant une partie
  layout.classList.add('sidebar-collapsed')
  sidebarToggle.textContent = '›'
  sidebarToggle.setAttribute('aria-expanded', 'false')
  sidebarToggle.setAttribute('aria-label', 'Afficher le panneau latéral')

    workspace.innerHTML = `
    <section class="game-view">

      <div class="game-bar">

        <div class="game-question">
          <span class="game-kicker">PLACE LE TERRITOIRE</span>
          <strong id="question-name">Chargement...</strong>
        </div>

        <div class="game-progress-group">

          <span class="game-stat" id="game-timer">00:00</span>

          <div class="game-progress">
            <div class="progress-label">
              <span>Progression</span>
              <strong id="progress-count">0 / 109</strong>
            </div>

            <div
              class="progress-track"
              id="progress-track"
              role="progressbar"
              aria-label="Progression du jeu"
              aria-valuemin="0"
              aria-valuemax="109"
              aria-valuenow="0"
            >
              <div id="progress-fill"></div>
            </div>
          </div>

          <span class="game-stat" id="game-score">0 pts</span>

        </div>

        <div class="game-actions">
          <button class="hint-button" id="hint-button" type="button">Indice <span>✦</span></button>
          <button class="pass-button" id="pass-button" type="button">Passer <span>↻</span></button>
        </div>

      </div>

      <div class="map-container">

        <div id="france-map"></div>

        <div class="found-panel">
          <div class="found-panel-header">
            <span>Territoires trouvés</span>
            <strong id="found-count">0</strong>
          </div>
          <div class="found-list" id="found-list" aria-live="polite"></div>
        </div>

        <div class="map-view-controls" aria-label="Vues rapides de la carte">
          <button type="button" id="map-view-previous" aria-label="Vue précédente" title="Vue précédente">‹</button>
          <span id="map-view-label">Métropole</span>
          <button type="button" id="map-view-next" aria-label="Vue suivante" title="Vue suivante">›</button>
        </div>

        <div class="game-results-overlay" id="game-results-overlay" hidden>
          <div class="game-results-card">
            <span class="eyebrow">PARTIE TERMINÉE</span>
            <h2 id="results-title">Résultats</h2>
            <div class="results-score"><strong id="results-score">0</strong><span>points</span></div>
            <div class="results-grid">
              <div><strong id="results-found">0 / 109</strong><span>Bonnes réponses</span></div>
              <div><strong id="results-errors">0</strong><span>Erreurs</span></div>
              <div><strong id="results-accuracy">0 %</strong><span>Précision</span></div>
              <div><strong id="results-time">00:00</strong><span>Temps écoulé</span></div>
            </div>
            <button type="button" class="primary-button" id="results-replay">
              Rejouer <span>↻</span>
            </button>

            <button type="button" class="primary-button" id="results-back">
              Retour à la configuration <span>→</span>
            </button>
          </div>
        </div>

      </div>

      <div class="map-footer">
        <span>© GeoQuiz – Atlas interactif</span>
        <span>Mode test · Tous les territoires français</span>
      </div>

    </section>
  `

  startFranceGame()

}

// ============================================
// 15. INITIALISATION DE LA PARTIE FRANCE
// ============================================

function startFranceGame() {
  const territories = appState.territories

  const departments = getDepartments(territories)
  const drom = getDROM(territories)
  const com = getCOM(territories)
  const otherTerritories = getOtherTerritories(territories)

  const dromCodes = new Set(
    drom.features.map(feature => String(feature.properties.code))
  )

  const metropolitanDepartments = {
    ...departments,
    features: departments.features.filter(
      feature => !dromCodes.has(String(feature.properties.code))
    )
  }

  const allTerritories = [
  ...departments.features,
  ...com.features,
  ...otherTerritories.features
  ]
  let selectedTerritories = allTerritories

if (launchConfig?.scope === 'metropole') {
  selectedTerritories = metropolitanDepartments.features
} else if (launchConfig?.scope === 'drom') {
  selectedTerritories = drom.features
} else if (launchConfig?.scope === 'com') {
  selectedTerritories = com.features
} else if (launchConfig?.scope === 'other') {
  selectedTerritories = otherTerritories.features
} else if (launchConfig?.scope === 'overseas') {
  selectedTerritories = [
    ...drom.features,
    ...com.features,
    ...otherTerritories.features
  ]
}

if (launchConfig?.quantity !== 'all') {
  const requested = launchConfig?.quantity === 'custom'
    ? Number(launchConfig.customQuantity) || 1
    : Number(launchConfig?.quantity) || allTerritories.length
  selectedTerritories = selectedTerritories.slice(0, Math.max(1, requested))
}

const orderedTerritories = launchConfig?.randomOrder === false
  ? [...selectedTerritories]
  : shuffleArray(selectedTerritories)

  const game = {
    questionQueue: orderedTerritories,
    foundCodes: new Set(),
    attemptsByCode: new Map(),
    score: 0,
    errors: 0,
    startedAt: Date.now(),
    elapsedSeconds: 0,
    clockInterval: null,
    finished: false,
    wrongCode: null,
    wrongTimer: null,
    hintTimer: null,
    hintFrame: null,
    mapSvg: null
  }

  const totalTerritories = game.questionQueue.length

  appState.game = game

  const container = document.querySelector('#france-map')

  const questionName = document.querySelector('#question-name')
  const progressCount = document.querySelector('#progress-count')
  const progressFill = document.querySelector('#progress-fill')
  const progressTrack = document.querySelector('#progress-track')
  const hintButton = document.querySelector('#hint-button')
  if (launchConfig?.hintsEnabled === false) hintButton.hidden = true
  const passButton = document.querySelector('#pass-button')
  const scoreDisplay = document.querySelector('#game-score')
  const timerDisplay = document.querySelector('#game-timer')
  const foundList = document.querySelector('#found-list')
  const foundCountDisplay = document.querySelector('#found-count')
  const regionToggle = document.querySelector('#region-borders-toggle')
  const viewLabel = document.querySelector('#map-view-label')

  const gameTerritories = selectedTerritories

  // ------------------------------------------
  // TERRITOIRE ACTUEL
  // ------------------------------------------

  function getCurrentTerritory() {
    return game.questionQueue[0] || null
  }

  function isTerritoryFound(code) {
    return game.foundCodes.has(String(code))
  }

  // ------------------------------------------
  // COULEURS
  // ------------------------------------------

  function getTerritoryFill(feature) {
    const code = String(feature.properties.code)

    if (game.foundCodes.has(code)) return '#36a269'
    if (game.wrongCode === code) return '#d94b4b'

    return 'var(--map-department-fill)'
  }

  function refreshMapColors() {
    if (!game.mapSvg) return

    game.mapSvg
      .selectAll('.departments path')
      .interrupt()
      .attr('fill', getTerritoryFill)

    game.mapSvg
      .selectAll('.marker-core')
      .interrupt()
      .attr('fill', item =>
        game.foundCodes.has(String(item.code))
          ? '#36a269'
          : '#0066ff'
      )
      .attr('stroke', '#ffffff')

    const mapNode = game.mapSvg.node()
    if (typeof mapNode.__geoquizRefreshLabels === 'function') mapNode.__geoquizRefreshLabels()
  }

  // ------------------------------------------
  // MAUVAISE RÉPONSE
  // ------------------------------------------

  function flashWrongMarkers(code) {
    game.mapSvg.selectAll('.marker-core')
      .filter(d => String(d.code) === String(code))
      .interrupt('wrong-flash')
      .attr('stroke', '#ffffff')
      .transition('wrong-flash')
      .duration(130)
      .attr('stroke', '#e53935')
      .transition('wrong-flash')
      .duration(180)
      .attr('stroke', '#ffffff')
  }

  function flashWrongDepartments(code) {
    const target = game.mapSvg.selectAll('.departments path')
      .filter(feature => String(feature?.properties?.code) === String(code))
    target.interrupt('wrong-flash')
      .transition('wrong-flash')
      .duration(130)
      .attr('fill', '#e53935')
      .transition('wrong-flash')
      .duration(180)
      .attr('fill', 'var(--map-department-fill)')
  }

  // ------------------------------------------
  // INDICES
  // ------------------------------------------

  function clearHintAnimation() {
    if (game.hintTimer) {
      clearTimeout(game.hintTimer)
      game.hintTimer = null
    }

    if (game.hintFrame !== null) {
      cancelAnimationFrame(game.hintFrame)
      game.hintFrame = null
    }

    if (!game.mapSvg) return

    game.mapSvg
      .selectAll('.departments path, .marker-core')
      .classed('hint-flash', false)
  }

  function showHint() {
    if (game.finished) return
    const currentTerritory = getCurrentTerritory()

    if (!currentTerritory || !game.mapSvg) return

    clearHintAnimation()

    const expectedCode = String(currentTerritory.properties.code)

    const hintTargets = game.mapSvg
      .selectAll('.departments path, .marker-core')
      .filter(feature => {
        const code =
          feature?.properties?.code ??
          feature?.code ??
          feature?.feature?.properties?.code

        return String(code) === expectedCode
      })

    if (hintTargets.empty()) {
      console.warn('Indice introuvable :', expectedCode)
      return
    }

    game.hintFrame = requestAnimationFrame(() => {
      hintTargets.classed('hint-flash', true)
      game.hintFrame = null
    })

    game.hintTimer = setTimeout(() => {
      hintTargets.classed('hint-flash', false)
      game.hintTimer = null
    }, 1100)
  }

  function formatTime(totalSeconds) {
    const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0')
    const seconds = (totalSeconds % 60).toString().padStart(2, '0')
    return `${minutes}:${seconds}`
  }

    function renderFoundList() {
    foundList.replaceChildren()

    const found = gameTerritories
      .filter(feature =>
        game.foundCodes.has(String(feature.properties.code))
      )
      .sort((a, b) => {
        const codeA = Number(a.properties.code)
        const codeB = Number(b.properties.code)

        return codeA - codeB ||
          a.properties.nom.localeCompare(b.properties.nom, 'fr')
      })

    foundCountDisplay.textContent = found.length

    found.forEach(feature => {
      const item = document.createElement('div')
      item.className = 'found-list-item'

      const code = document.createElement('span')
      code.className = 'found-list-code'
      code.textContent = feature.properties.code

      const name = document.createElement('span')
      name.className = 'found-list-name'
      name.textContent = feature.properties.nom

      item.append(code, name)
      foundList.append(item)
    })
  }

  function updateClock() {
    game.elapsedSeconds = Math.floor((Date.now() - game.startedAt) / 1000)
    timerDisplay.textContent = formatTime(game.elapsedSeconds)
  }

  function pointsForAttempts(wrongAttempts) {
    return [10, 5, 2, 1, 0][Math.min(wrongAttempts, 4)]
  }

  function finishGame(voluntary = false) {
    if (game.finished) return
    updateClock()
    game.finished = true
    if (game.clockInterval) clearInterval(game.clockInterval)
    clearHintAnimation()
    if (game.wrongTimer) clearTimeout(game.wrongTimer)

    const foundCount = game.foundCodes.size
    const totalAttempts = foundCount + game.errors
    const accuracy = totalAttempts ? Math.round((foundCount / totalAttempts) * 100) : 0

    document.querySelector('#results-title').textContent = voluntary ? 'Partie terminée' : 'Bravo, tous les territoires sont trouvés !'
    document.querySelector('#results-score').textContent = game.score
    document.querySelector('#results-found').textContent = `${foundCount} / ${totalTerritories}`
    document.querySelector('#results-errors').textContent = game.errors
    document.querySelector('#results-accuracy').textContent = `${accuracy} %`
    document.querySelector('#results-time').textContent = formatTime(game.elapsedSeconds)
    document.querySelector('#game-results-overlay').hidden = false
    hintButton.disabled = true
    passButton.disabled = true
  }

  // ------------------------------------------
  // INTERFACE
  // ------------------------------------------

  function updateGameInterface() {
    const foundCount = game.foundCodes.size

    const percentage = totalTerritories > 0
      ? (foundCount / totalTerritories) * 100
      : 0

    progressCount.textContent =
      `${foundCount} / ${totalTerritories}`

    progressFill.style.width = `${percentage}%`

    progressTrack.setAttribute('aria-valuenow', String(foundCount))
    progressTrack.setAttribute('aria-valuemax', String(totalTerritories))

    const currentTerritory = getCurrentTerritory()

    scoreDisplay.textContent = `${game.score} pts`
    renderFoundList()

    if (!currentTerritory) {
      questionName.textContent = 'Tous les territoires sont trouvés !'
      finishGame(false)
      return
    }

    questionName.textContent =
      `${currentTerritory.properties.nom} (${currentTerritory.properties.code})`

    hintButton.disabled = false
    passButton.disabled = false
    passButton.innerHTML = 'Passer <span>↻</span>'
  }

  // ------------------------------------------
  // VALIDATION
  // ------------------------------------------

  function handleTerritoryClick(feature) {
    if (game.finished) return
    const currentTerritory = getCurrentTerritory()

    if (!currentTerritory) return

    const clickedCode = String(feature.properties.code)
    const expectedCode = String(currentTerritory.properties.code)

    if (game.foundCodes.has(clickedCode)) return

    if (clickedCode !== expectedCode) {
      game.errors += 1
      game.attemptsByCode.set(expectedCode, (game.attemptsByCode.get(expectedCode) || 0) + 1)
      game.wrongCode = clickedCode

      refreshMapColors()
      flashWrongMarkers(clickedCode)
      flashWrongDepartments(clickedCode)

      if (game.wrongTimer) clearTimeout(game.wrongTimer)

      game.wrongTimer = setTimeout(() => {
        game.wrongCode = null
        game.wrongTimer = null
        refreshMapColors()
      }, 450)

      return
    }

    clearHintAnimation()

    const wrongAttempts = game.attemptsByCode.get(expectedCode) || 0
    game.score += pointsForAttempts(wrongAttempts)
    game.foundCodes.add(expectedCode)
    game.questionQueue.shift()
    game.wrongCode = null

    if (game.wrongTimer) {
      clearTimeout(game.wrongTimer)
      game.wrongTimer = null
    }

    refreshMapColors()
    updateGameInterface()
  }

  // ------------------------------------------
  // PASSER
  // ------------------------------------------

  function passCurrentTerritory() {
    if (game.finished || game.questionQueue.length === 0) return

    clearHintAnimation()

    if (game.questionQueue.length > 1) {
      const passedTerritory = game.questionQueue.shift()
      game.questionQueue.push(passedTerritory)
    }

    updateGameInterface()
  }

  hintButton.addEventListener('click', showHint)
  passButton.addEventListener('click', passCurrentTerritory)
  

  // ------------------------------------------
  // CARTE
  // ------------------------------------------

  createMap(
    container,
    collection(gameTerritories),
    {
      interactive: true,
      zoomable: true,
      worldGeoJSON: appState.worldGeoJSON,
      featureFill: getTerritoryFill,
      onFeatureClick: handleTerritoryClick,
      isFeatureFound: isTerritoryFound,
      initialFocusGeoJSON: metropolitanDepartments,
      revealedGeoJSON: collection(gameTerritories),
      regionBoundaries: Boolean(launchConfig?.regionBoundaries)
    }
  )

  game.mapSvg = d3.select(container).select('svg')

  const mapNode = game.mapSvg.node()
  const mapViews = [
    { key: 'metropole', label: 'Métropole' },
    { key: 'overseas-west', label: 'Outre-mer Ouest' },
    { key: 'overseas-east', label: 'Outre-mer Est' }
  ]
  let currentMapView = 0
  function changeMapView(direction) {
    currentMapView = (currentMapView + direction + mapViews.length) % mapViews.length
    const view = mapViews[currentMapView]
    viewLabel.textContent = view.label
    if (typeof mapNode.__geoquizSetView === 'function') mapNode.__geoquizSetView(view.key)
  }
  document.querySelector('#map-view-previous').addEventListener('click', () => changeMapView(-1))
  document.querySelector('#map-view-next').addEventListener('click', () => changeMapView(1))
  regionToggle.addEventListener('change', () => {
    if (typeof mapNode.__geoquizSetRegions === 'function') mapNode.__geoquizSetRegions(regionToggle.checked)
  })

  document.querySelector('#results-replay').addEventListener('click', () => {
  destroyGame()
  navigateTo('game')
})

document.querySelector('#results-back').addEventListener('click', () => {
  navigateTo('configuration')
})

  game.clockInterval = setInterval(updateClock, 1000)
  updateClock()

  updateGameInterface()
  refreshMapColors()

  // ------------------------------------------
  // QUITTER LA PARTIE
  // ------------------------------------------

  document.querySelector('#exit-game').onclick = () => {
    const confirmed = window.confirm(
      'Veux-tu vraiment interrompre cette partie et afficher les résultats ?'
    )

    if (!confirmed) return

    finishGame(true)
  }

  // ------------------------------------------
  // DIAGNOSTIC
  // ------------------------------------------

  console.log('GeoQuiz — Partie France initialisée')
  console.log('Départements :', departments.features.length)
  console.log('Métropole :', metropolitanDepartments.features.length)
  console.log('DROM :', drom.features.length)
  console.log('COM :', com.features.length)
  console.log('Autres territoires :', otherTerritories.features.length)
  console.log('Territoires dans le jeu :', totalTerritories)
}

// ============================================
// 16. DÉMARRAGE
// ============================================

async function startApplication() {
  workspace.innerHTML = `
    <div class="loading-screen">
      <div class="loading-globe">🌍</div>
      <p>Préparation de l'atlas...</p>
    </div>
  `

  await loadApplicationData()
}

startApplication()
