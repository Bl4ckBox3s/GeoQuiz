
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

const appState = {
  view: 'home',
  theme: localStorage.getItem('geoquiz-theme') === 'dark'
    ? 'dark'
    : 'light',
  territories: null,
  worldGeoJSON: null,
  game: null
}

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
          data-view="france"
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
  if (view === 'france' && !appState.territories) return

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
      (appState.view === 'configuration' && button.dataset.view === 'france') ||
      (appState.view === 'game' && button.dataset.view === 'france')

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
    navigateTo('france')
  })
}

// ============================================
// 11. SÉLECTION DU JEU
// ============================================

function renderFranceSelection() {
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
          ← Retour aux univers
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
    navigateTo('france')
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

        <div class="game-actions">
          <button class="hint-button" id="hint-button" type="button">
            Indice <span>✦</span>
          </button>

          <button class="pass-button" id="pass-button" type="button">
            Passer <span>↻</span>
          </button>

          <button class="exit-game-button" id="exit-game" type="button">
            ✕
          </button>
        </div>

      </div>

      <div class="map-container">
        <div id="france-map"></div>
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

  const game = {
    questionQueue: shuffleArray(allTerritories),
    foundCodes: new Set(),
    wrongCode: null,
    wrongTimer: null,
    hintTimer: null,
    hintFrame: null,
    mapSvg: null
  }

  appState.game = game

  const container = document.querySelector('#france-map')

  const questionName = document.querySelector('#question-name')
  const progressCount = document.querySelector('#progress-count')
  const progressFill = document.querySelector('#progress-fill')
  const progressTrack = document.querySelector('#progress-track')
  const hintButton = document.querySelector('#hint-button')
  const passButton = document.querySelector('#pass-button')

  const totalTerritories = game.questionQueue.length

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
  }

  // ------------------------------------------
  // MAUVAISE RÉPONSE
  // ------------------------------------------

  function flashWrongMarkers(code) {
    game.mapSvg
      .selectAll('.marker-core')
      .filter(d => String(d.code) === String(code))
      .interrupt()
      .attr('fill', '#0066ff')
      .attr('stroke', '#ffffff')
      .transition('wrong-flash')
      .duration(180)
      .attr('stroke', '#e53935')
      .transition('wrong-flash')
      .duration(180)
      .attr('stroke', '#ffffff')
      .transition('wrong-flash')
      .duration(180)
      .attr('stroke', '#e53935')
      .transition('wrong-flash')
      .duration(180)
      .attr('stroke', '#ffffff')
      .transition('wrong-flash')
      .duration(180)
      .attr('stroke', '#e53935')
      .transition('wrong-flash')
      .duration(180)
      .attr('stroke', '#ffffff')
  }

  function flashWrongDepartments(code) {
    game.mapSvg
      .selectAll('.departments path')
      .filter(feature =>
        String(feature?.properties?.code) === String(code)
      )
      .interrupt('wrong-flash')
      .attr('fill', '#e53935')
      .transition('wrong-flash')
      .duration(180)
      .attr('fill', 'var(--map-department-fill)')
      .transition('wrong-flash')
      .duration(180)
      .attr('fill', '#e53935')
      .transition('wrong-flash')
      .duration(180)
      .attr('fill', 'var(--map-department-fill)')
      .transition('wrong-flash')
      .duration(180)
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

    if (!currentTerritory) {
      questionName.textContent = 'Bravo ! Partie terminée'
      hintButton.disabled = true
      passButton.disabled = true
      passButton.textContent = 'Terminé ✓'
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
    const currentTerritory = getCurrentTerritory()

    if (!currentTerritory) return

    const clickedCode = String(feature.properties.code)
    const expectedCode = String(currentTerritory.properties.code)

    if (game.foundCodes.has(clickedCode)) return

    if (clickedCode !== expectedCode) {
      game.wrongCode = clickedCode

      refreshMapColors()
      flashWrongMarkers(clickedCode)
      flashWrongDepartments(clickedCode)

      if (game.wrongTimer) clearTimeout(game.wrongTimer)

      game.wrongTimer = setTimeout(() => {
        game.wrongCode = null
        game.wrongTimer = null
        refreshMapColors()
      }, 1000)

      return
    }

    clearHintAnimation()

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
    if (game.questionQueue.length === 0) return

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
    collection(allTerritories),
    {
      interactive: true,
      zoomable: true,
      worldGeoJSON: appState.worldGeoJSON,
      featureFill: getTerritoryFill,
      onFeatureClick: handleTerritoryClick,
      isFeatureFound: isTerritoryFound,
      initialFocusGeoJSON: metropolitanDepartments,
      revealedGeoJSON: collection(allTerritories)
    }
  )

  game.mapSvg = d3.select(container).select('svg')

  updateGameInterface()
  refreshMapColors()

  // ------------------------------------------
  // QUITTER LA PARTIE
  // ------------------------------------------

  document.querySelector('#exit-game').addEventListener('click', () => {
    destroyGame()
    appState.view = 'configuration'
    renderView()
  })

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
