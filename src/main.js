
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
        <div class="info-label">TERRITOIRE SÉLECTIONNÉ</div>
        <h2>France</h2>
        <p>
          Sélectionnez un département sur la carte
          pour découvrir ses informations.
        </p>
      </div>

      <div class="sidebar-group">
        <h3>COUCHES CARTOGRAPHIQUES</h3>
        <label><input type="checkbox" checked disabled /> Départements</label>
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
      <div class="map-tabs">
        <button class="map-tab active" data-map="metropole">
          Métropole · 96
        </button>

        <button class="map-tab" data-map="drom">
          Départements et régions d'outre-mer (DROM) · 5
        </button>

        <button class="map-tab" data-map="com">
          Collectivités d'outre-mer (COM) · 5
        </button>

        <button class="map-tab" data-map="autres">
          Autres territoires · 3
        </button>
      </div>

      <div class="map-container">
        <div id="france-map"></div>
      </div>

      <div class="map-footer">
        <span>© GeoQuiz – Atlas interactif</span>
        <span>Projection géographique : France</span>
      </div>
    </section>
  </main>
`

// ==============================
// BARRE LATÉRALE
// ==============================

const sidebarLayout = document.querySelector('.layout')
const sidebarToggle = document.querySelector('#sidebar-toggle')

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
  'SURFACES APRÈS CORRECTION :',
  worldGeoJSON.features.map(feature => d3.geoArea(feature)).slice(0, 5)
)
    console.log('NOMBRE DE FORMES :', worldGeoJSON.features.length)

console.log(
  'TYPES DE GÉOMÉTRIE :',
  JSON.stringify([
    ...new Set(
      worldGeoJSON.features.map(
        feature => feature.geometry?.type
      )
    )
  ])
)

console.log(
  'PREMIÈRE FORME :',
  JSON.stringify(worldGeoJSON.features[0], null, 2)
)

console.log(
  'PREMIÈRE GÉOMÉTRIE :',
  worldGeoJSON.features[0]?.geometry?.type
)

    console.log(
      'Carte mondiale chargée :',
      worldGeoJSON.features.length,
      'territoires'
    )

    // ==============================
    // DÉPARTEMENTS MÉTROPOLITAINS
    // ==============================

    const metropolitanDepartments = {
      ...departments,

      features: departments.features.filter(
        department =>
          !drom.features.some(
            overseas =>
              overseas.properties.code === department.properties.code
          )
      )
    }

    const container = document.querySelector('#france-map')

    // ==============================
    // AFFICHAGE DES CARTES
    // ==============================

    function showMap(type) {
      container.innerHTML = ''

      container.classList.toggle(
        'territory-grid',
        type !== 'metropole'
      )

      let selectedFeatures

      if (type === 'metropole') {
        selectedFeatures = metropolitanDepartments.features
      } else if (type === 'drom') {
        selectedFeatures = drom.features
      } else if (type === 'com') {
        selectedFeatures = com.features
      } else {
        selectedFeatures = otherTerritories.features
      }

      // Carte principale : France + monde + brouillard
      if (type === 'metropole') {
        createMap(
          container,
          {
            type: 'FeatureCollection',
            features: selectedFeatures
          },
          {
            interactive: true,
            zoomable: true,
            worldGeoJSON,

            revealedGeoJSON: {
              type: 'FeatureCollection',
              features: [
                ...departments.features,
                ...drom.features,
                ...com.features,
                ...otherTerritories.features
              ]
            }
          }
        )

        return
      }

      // Cartes individuelles des territoires
      selectedFeatures.forEach(feature => {
        const card = document.createElement('div')
        card.className = 'territory-card'

        const title = document.createElement('h3')
        title.textContent = feature.properties.nom

        const mapArea = document.createElement('div')
        mapArea.className = 'territory-map'

        card.append(title, mapArea)
        container.appendChild(card)

        // Image spéciale pour la Polynésie française
        if (feature.properties.code === '987') {
          const img = document.createElement('img')

          img.src = '/images/Polynésie_française_map.png'
          img.alt = 'Carte de la Polynésie française'
          img.className = 'territory-image'

          mapArea.appendChild(img)

          return
        }

        createMap(mapArea, {
          type: 'FeatureCollection',
          features: [feature]
        })
      })
    }

    // ==============================
    // NAVIGATION ENTRE LES CARTES
    // ==============================

    document.querySelectorAll('.map-tab').forEach(button => {
      button.addEventListener('click', () => {
        document.querySelectorAll('.map-tab').forEach(tab => {
          tab.classList.remove('active')
        })

        button.classList.add('active')

        showMap(button.dataset.map)
      })
    })

    // Affichage initial
    showMap('metropole')

    console.log('GeoQuiz – Données chargées')
    console.log('Territoires :', territories.features.length)
    console.log('Départements :', departments.features.length)
    console.log('DROM :', drom.features.length)
    console.log('COM :', com.features.length)
    console.log('Autres territoires :', otherTerritories.features.length)

  } catch (error) {
    console.error('Erreur GeoQuiz :', error)
  }
}

testGeographicData()
