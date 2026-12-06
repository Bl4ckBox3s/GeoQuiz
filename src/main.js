
import './style.css'
import {
  loadTerritories,
  getDepartments,
  getDROM,
  getCOM,
  getOtherTerritories
} from './data.js'
import { createMap } from './map.js'
import { topology } from 'topojson-server'
import { merge } from 'topojson-client'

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
      <p>Sélectionnez un département sur la carte pour découvrir ses informations.</p>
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

// Récupération du thème enregistré
const savedTheme = localStorage.getItem('geoquiz-theme')
applyTheme(savedTheme === 'dark' ? 'dark' : 'light')

// Changement de thème au clic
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

    // Les 96 départements métropolitains
    const metropolitanDepartments = {
      ...departments,
      features: departments.features.filter(
        department => !drom.features.some(
          overseas => overseas.properties.code === department.properties.code
        )
      ),
    }

    // Les 8 départements d'Île-de-France
    const IDF_CODES = new Set([
      "75", "77", "78", "91",
      "92", "93", "94", "95"
    ])

    const ileDeFranceDepartments = {
      ...metropolitanDepartments,
      features: metropolitanDepartments.features.filter(
        department => IDF_CODES.has(department.properties.code)
      ),
    }

    // Les autres départements métropolitains
    const otherMetropolitanDepartments = {
      ...metropolitanDepartments,
      features: metropolitanDepartments.features.filter(
        department => !IDF_CODES.has(department.properties.code)
      ),
    }

    // Conversion des départements franciliens en TopoJSON
    const idfTopology = topology(
      { departments: ileDeFranceDepartments },
      {
        departments: feature => feature.geometry,
      }
    )

    // Fusion des 8 départements en une seule géométrie
    const ileDeFranceOutline = merge(
      idfTopology,
      idfTopology.objects.departments.geometries
    )

    // Création de la forme GeoJSON de l'Île-de-France
    const ileDeFranceFeature = {
      type: "Feature",
      properties: {
        nom: "Île-de-France",
        code: "IDF",
      },
      geometry: ileDeFranceOutline,
    }

    const container = document.querySelector("#france-map")

    function showMap(type) {
      container.innerHTML = ""
      container.classList.toggle("territory-grid", type !== "metropole")

      let selectedFeatures

      if (type === "metropole") {
        selectedFeatures = [
          ...otherMetropolitanDepartments.features,
          ileDeFranceFeature,
        ]
      } else if (type === "drom") {
        selectedFeatures = drom.features
      } else if (type === "com") {
        selectedFeatures = com.features
      } else {
        selectedFeatures = otherTerritories.features
      }

      if (type === "metropole") {
        createMap(
          container,
          {
            type: "FeatureCollection",
            features: selectedFeatures,
          },
          {
            interactive: true,
            idfDepartments: ileDeFranceDepartments,
          }
        )
      } else {
        selectedFeatures.forEach(feature => {
          const card = document.createElement("div")
          card.className = "territory-card"

          const title = document.createElement("h3")
          title.textContent = feature.properties.nom

          const mapArea = document.createElement("div")
          mapArea.className = "territory-map"

          card.append(title, mapArea)
          container.appendChild(card)

          if (feature.properties.code === "987") {
            const img = document.createElement("img")
            img.src = "/images/Polynésie_française_map.png"
            img.alt = "Carte de la Polynésie française"
            img.className = "territory-image"
            mapArea.appendChild(img)
          } else {
            createMap(mapArea, {
              type: "FeatureCollection",
              features: [feature],
            })
          }
        })
      }
    }

    // Navigation entre les cartes
    document.querySelectorAll(".map-tab").forEach(button => {
      button.addEventListener("click", () => {
        document.querySelectorAll(".map-tab").forEach(tab => {
          tab.classList.remove("active")
        })

        button.classList.add("active")
        showMap(button.dataset.map)
      })
    })

    showMap("metropole")

    console.log("GeoQuiz – Vérification des données")
    console.log("Territoires chargés :", territories.features.length)
    console.log("Départements :", departments.features.length)
    console.log("Autres territoires :", otherTerritories.features.length)

  } catch (error) {
    console.error("Erreur GeoQuiz :", error)
  }
}

testGeographicData()