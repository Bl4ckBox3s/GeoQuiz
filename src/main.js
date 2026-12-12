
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

// ==============================
// STRUCTURE DE L'APPLICATION
// ==============================

document.querySelector('#app').innerHTML = `
  <header class="topbar">
    <div class="brand">
      <span class="brand-icon">🌍</span>
      <span>GEOQUIZ</span>
    </div>

    <div class="header-center">
      ATLAS GÉOGRAPHIQUE
    </div>

    <div class="header-right">
      <span class="status-dot"></span>
      France

      <button
        class="theme-toggle"
        id="theme-toggle"
        type="button"
        aria-label="Activer le mode sombre"
        title="Changer de thème"
      >
        🌙
      </button>
    </div>
  </header>

  <main class="layout">
    <aside class="sidebar">
      <div class="sidebar-title">
        <span>EXPLORATION</span>
        <span class="menu-icon">☰</span>
      </div>

      <div class="info-card">
        <div class="info-label">MODE DE JEU</div>
        <h2>Test des territoires</h2>
        <p>
          Place les territoires demandés sur la carte.
          Les bonnes réponses sont conservées.
        </p>
      </div>

      <div class="sidebar-group">
        <h3>COUCHES CARTOGRAPHIQUES</h3>
        <label><input type="checkbox" checked disabled /> Territoires</label>
        <label><input type="checkbox" disabled /> Numéros</label>
        <label><input type="checkbox" disabled /> Villes principales</label>
        <label><input type="checkbox" disabled /> Relief</label>
      </div>

      <div class="sidebar-group">
        <h3>APPARENCE</h3>
        <div class="color-preview">
          <span></span><span></span><span></span>
          <span></span><span></span><span></span>
        </div>
        <p>Palette géographique</p>
      </div>

      <div class="sidebar-bottom">
        GEOQUIZ · VERSION 0.1
      </div>
    </aside>

    <button
      class="sidebar-toggle"
      id="sidebar-toggle"
      type="button"
      aria-label="Masquer le panneau latéral"
      aria-expanded="true"
      title="Masquer ou afficher le panneau"
    >
      ‹
    </button>

    <section class="map-section">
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
            role="progressbar"
            aria-label="Progression du jeu"
            aria-valuemin="0"
            aria-valuemax="109"
            aria-valuenow="0"
            id="progress-track"
          >
            <div id="progress-fill"></div>
          </div>
        </div>

        <div class="game-actions">
          <button
            class="hint-button"
            id="hint-button"
            type="button"
            title="Faire clignoter le bon territoire"
          >
            Indice <span>✦</span>
          </button>

          <button
            class="pass-button"
            id="pass-button"
            type="button"
          >
            Passer <span>↻</span>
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
  </main>
`

// ==============================
// BARRE LATÉRALE
// ==============================

const sidebarLayout = document.querySelector('.layout')
const sidebarToggle = document.querySelector('#sidebar-toggle')

// Sidebar repliée par défaut au chargement
sidebarLayout.classList.add('sidebar-collapsed')

sidebarToggle.textContent = '›'
sidebarToggle.setAttribute('aria-expanded', 'false')
sidebarToggle.setAttribute(
  'aria-label',
  'Afficher le panneau latéral'
)

sidebarToggle.addEventListener('click', () => {
  const isCollapsed =
    sidebarLayout.classList.toggle('sidebar-collapsed')

  sidebarToggle.textContent = isCollapsed ? '›' : '‹'

  sidebarToggle.setAttribute(
    'aria-expanded',
    String(!isCollapsed)
  )

  sidebarToggle.setAttribute(
    'aria-label',
    isCollapsed
      ? 'Afficher le panneau latéral'
      : 'Masquer le panneau latéral'
  )
})

// ==============================
// GESTION DU THÈME
// ==============================

const themeToggle = document.querySelector('#theme-toggle')

function applyTheme(theme) {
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

const savedTheme = localStorage.getItem('geoquiz-theme')

applyTheme(savedTheme === 'dark' ? 'dark' : 'light')

themeToggle.addEventListener('click', () => {
  const newTheme =
    document.documentElement.dataset.theme === 'dark'
      ? 'light'
      : 'dark'

  applyTheme(newTheme)

  localStorage.setItem('geoquiz-theme', newTheme)
})

// ==============================
// OUTILS DU JEU
// ==============================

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

// ==============================
// CHARGEMENT DES DONNÉES
// ==============================

async function testGeographicData() {
  try {
    const territories = await loadTerritories()

    const departments = getDepartments(territories)
    const drom = getDROM(territories)
    const com = getCOM(territories)
    const otherTerritories = getOtherTerritories(territories)

    // ==============================
    // CARTE MONDIALE
    // ==============================

    const worldResponse = await fetch(
      '/data/world/world_map_units_simplified_5%.geojson'
    )

    if (!worldResponse.ok) {
      throw new Error('Impossible de charger la carte mondiale')
    }

    const worldGeoJSON = await worldResponse.json()

    // Correction de l'orientation des anneaux pour D3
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

    worldGeoJSON.features.forEach(correctWorldOrientation)

    console.log(
      'Carte mondiale chargée :',
      worldGeoJSON.features.length,
      'territoires'
    )

    // ==============================
    // DÉPARTEMENTS MÉTROPOLITAINS
    // ==============================

    const dromCodes = new Set(
      drom.features.map(feature =>
        String(feature.properties.code)
      )
    )

    const metropolitanDepartments = {
      ...departments,

      features: departments.features.filter(
        department =>
          !dromCodes.has(String(department.properties.code))
      )
    }

    // ==============================
    // TOUS LES TERRITOIRES FRANÇAIS
    // ==============================

    const allTerritories = [
      ...departments.features,
      ...com.features,
      ...otherTerritories.features
    ]

    console.log('Territoires réunis :', allTerritories.length)

    // ==============================
    // CONTENEUR DE LA CARTE
    // ==============================

    const container = document.querySelector('#france-map')

    // ==============================
    // ÉTAT DU JEU
    // ==============================

    const questionQueue = shuffleArray(allTerritories)
    const foundCodes = new Set()

    let wrongCode = null
    let wrongTimer = null
    let hintTimer = null
    let hintFrame = null
    let mapSvg = null

    const questionName = document.querySelector('#question-name')
    const progressCount = document.querySelector('#progress-count')
    const progressFill = document.querySelector('#progress-fill')
    const progressTrack = document.querySelector('#progress-track')
    const hintButton = document.querySelector('#hint-button')
    const passButton = document.querySelector('#pass-button')

    const totalTerritories = questionQueue.length

    // ==============================
    // TERRITOIRE ACTUELLEMENT DEMANDÉ
    // ==============================

    function getCurrentTerritory() {
      return questionQueue[0] || null
    }

    function isTerritoryFound(code) {
      return foundCodes.has(String(code))
    }

    // ==============================
    // COULEURS DE LA CARTE
    // ==============================

    function getTerritoryFill(feature) {
      const code = String(feature.properties.code)

      if (foundCodes.has(code)) {
        return '#36a269'
      }

      if (wrongCode === code) {
        return '#d94b4b'
      }

      return 'var(--map-department-fill)'
    }

    function refreshMapColors() {
      if (!mapSvg) return

      // Territoires dessinés sous forme de polygones
      mapSvg
        .selectAll('.departments path')
        .interrupt()
        .attr('fill', getTerritoryFill)

      // Marqueurs ultramarins :
// centre bleu si non validés, vert si validés.
// Contour blanc au repos.
mapSvg
  .selectAll('.marker-core')
  .interrupt()
  .attr('fill', item =>
    foundCodes.has(String(item.code))
      ? '#36a269'
      : '#0066ff'
  )
  .attr('stroke', '#ffffff')
    }

    // ==============================
    // CLIGNOTEMENT ROUGE DES MARQUEURS
    // ==============================

    function flashWrongMarkers(code) {
      d3.selectAll('.marker-core')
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

    // ==============================
// CLIGNOTEMENT ROUGE DES DÉPARTEMENTS
// ==============================

function flashWrongDepartments(code) {
  mapSvg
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
    // ==============================
    // ARRÊTER UN INDICE EN COURS
    // ==============================

    function clearHintAnimation() {
      if (hintTimer) {
        clearTimeout(hintTimer)
        hintTimer = null
      }

      if (hintFrame !== null) {
        cancelAnimationFrame(hintFrame)
        hintFrame = null
      }

      if (!mapSvg) return

      mapSvg
        .selectAll('.departments path, .marker-core')
        .classed('hint-flash', false)
    }

    // ==============================
    // BOUTON INDICE
    // ==============================

    function showHint() {
      const currentTerritory = getCurrentTerritory()

      if (!currentTerritory || !mapSvg) return

      clearHintAnimation()

      const expectedCode = String(
        currentTerritory.properties.code
      )

      const hintTargets = mapSvg
        .selectAll('.departments path, .marker-core')
        .filter(feature => {
          const code =
            feature?.properties?.code ??
            feature?.code ??
            feature?.feature?.properties?.code

          return String(code) === expectedCode
        })

      if (hintTargets.empty()) {
        console.warn(
          'Indice : territoire introuvable sur la carte :',
          expectedCode
        )
        return
      }

      hintTargets.classed('hint-flash', false)

      hintFrame = requestAnimationFrame(() => {
        hintTargets.classed('hint-flash', true)
        hintFrame = null
      })

      hintTimer = setTimeout(() => {
        hintTargets.classed('hint-flash', false)
        hintTimer = null
      }, 1100)
    }

    hintButton.addEventListener('click', showHint)

    // ==============================
    // AFFICHAGE DE LA PROGRESSION
    // ==============================

    function updateGameInterface() {
      const foundCount = foundCodes.size

      const percentage = totalTerritories > 0
        ? (foundCount / totalTerritories) * 100
        : 0

      progressCount.textContent =
        `${foundCount} / ${totalTerritories}`

      progressFill.style.width = `${percentage}%`

      progressTrack.setAttribute(
        'aria-valuenow',
        String(foundCount)
      )

      progressTrack.setAttribute(
        'aria-valuemax',
        String(totalTerritories)
      )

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

    // ==============================
    // VALIDATION D'UNE RÉPONSE
    // ==============================

    function handleTerritoryClick(feature) {
      const currentTerritory = getCurrentTerritory()

      if (!currentTerritory) return

      const clickedCode = String(feature.properties.code)
      const expectedCode = String(currentTerritory.properties.code)

      // Ignorer les territoires déjà trouvés
      if (foundCodes.has(clickedCode)) return

      // Mauvaise réponse
if (clickedCode !== expectedCode) {
  wrongCode = clickedCode

  refreshMapColors()

  // Clignotement des marqueurs ultramarins.
  flashWrongMarkers(clickedCode)

  // Clignotement des départements métropolitains.
  flashWrongDepartments(clickedCode)

        if (wrongTimer) {
          clearTimeout(wrongTimer)
        }

        wrongTimer = setTimeout(() => {
          wrongCode = null
          wrongTimer = null
          refreshMapColors()
        }, 1000)

        return
      }

      // Bonne réponse
      clearHintAnimation()

      foundCodes.add(expectedCode)
      questionQueue.shift()

      wrongCode = null

      if (wrongTimer) {
        clearTimeout(wrongTimer)
        wrongTimer = null
      }

      // Les polygones et tous les marqueurs associés
      // passent au vert et y restent.
      refreshMapColors()
      updateGameInterface()
    }

    // ==============================
    // PASSER UN TERRITOIRE
    // ==============================

    function passCurrentTerritory() {
      if (questionQueue.length === 0) return

      clearHintAnimation()

      if (questionQueue.length > 1) {
        const passedTerritory = questionQueue.shift()
        questionQueue.push(passedTerritory)
      }

      updateGameInterface()
    }

    passButton.addEventListener(
      'click',
      passCurrentTerritory
    )

    // ==============================
    // AFFICHAGE DE LA CARTE
    // ==============================

    createMap(
      container,
      {
        type: 'FeatureCollection',
        features: allTerritories
      },
      {
        interactive: true,
        zoomable: true,
        worldGeoJSON,

        featureFill: getTerritoryFill,

        onFeatureClick: handleTerritoryClick,

        // La carte sait désormais quels territoires
        // ont déjà été validés par le joueur.
        isFeatureFound: isTerritoryFound,

        initialFocusGeoJSON: metropolitanDepartments,

        revealedGeoJSON: {
          type: 'FeatureCollection',
          features: allTerritories
        }
      }
    )

    // ==============================
    // RÉCUPÉRATION DU SVG
    // ==============================

    mapSvg = d3.select(container).select('svg')

    updateGameInterface()
    refreshMapColors()

    // ==============================
    // DIAGNOSTIC DES DONNÉES
    // ==============================

    console.log('GeoQuiz – Données chargées')

    console.log(
      'Total des territoires français :',
      territories.features.length
    )

    console.log(
      'Départements français :',
      departments.features.length
    )

    console.log(
      'Départements métropolitains :',
      metropolitanDepartments.features.length
    )

    console.log('DROM :', drom.features.length)
    console.log('COM :', com.features.length)

    console.log(
      'Autres territoires :',
      otherTerritories.features.length
    )

    console.log(
      'Territoires dans le jeu :',
      totalTerritories
    )

  } catch (error) {
    console.error('Erreur GeoQuiz :', error)
  }
}

testGeographicData()
