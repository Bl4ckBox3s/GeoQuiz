// ============================================
// GEOQUIZ — DONNÉES GÉOGRAPHIQUES
// ============================================

const GEOJSON_URL = "/data/france_departements.geojson";

// ============================================
// 1. CODES DES TERRITOIRES
// ============================================

// Les 5 départements et régions d'outre-mer
const DROM_CODES = new Set([
  "971", // Guadeloupe
  "972", // Martinique
  "973", // Guyane
  "974", // La Réunion
  "976", // Mayotte
]);

// Les 5 collectivités d'outre-mer
const COM_CODES = new Set([
  "975", // Saint-Pierre-et-Miquelon
  "977", // Saint-Barthélemy
  "978", // Saint-Martin
  "986", // Wallis-et-Futuna
  "987", // Polynésie française
]);

// Les 3 autres territoires
const OTHER_TERRITORY_CODES = new Set([
  "984", // Terres australes et antarctiques françaises
  "988", // Nouvelle-Calédonie
  "989", // Île de Clipperton
]);

// Les territoires qui ne sont pas des départements.
// Les DROM restent bien comptés parmi les 101 départements.
const NON_DEPARTMENT_CODES = new Set([
  ...COM_CODES,
  ...OTHER_TERRITORY_CODES,
]);

// ============================================
// 2. CORRECTION DE L'ENCODAGE
// ============================================

function fixEncoding(value) {
  if (typeof value !== "string") return value;

  // Évite de retraiter les noms déjà correctement encodés.
  if (!/[ÃÂÅ]/.test(value)) return value;

  try {
    const bytes = Uint8Array.from(
      value,
      character => character.charCodeAt(0)
    );

    const corrected = new TextDecoder("utf-8").decode(bytes);

    return corrected.includes("\uFFFD") ? value : corrected;
  } catch {
    return value;
  }
}

// ============================================
// 3. CHARGEMENT DES TERRITOIRES
// ============================================

export async function loadTerritories() {
  const response = await fetch(GEOJSON_URL);

  if (!response.ok) {
    throw new Error(
      `Erreur de chargement du GeoJSON : ${response.status}`
    );
  }

  const geojson = await response.json();

  if (!Array.isArray(geojson.features)) {
    throw new Error("Format GeoJSON invalide.");
  }

  const territories = geojson.features.map(feature => {
    const originalName = feature.properties?.nom ?? "";

    return {
      ...feature,
      properties: {
        ...feature.properties,
        code: String(feature.properties?.code ?? ""),
        nom: fixEncoding(originalName).replace("ÃŽle", "Île"),
      },
    };
  });

  if (territories.length !== 109) {
    throw new Error(
      `Nombre de territoires inattendu : ${territories.length}`
    );
  }

  return {
    type: "FeatureCollection",
    features: territories,
  };
}

// ============================================
// 4. RÉCUPÉRATION DES DÉPARTEMENTS
// ============================================

// 101 départements, DROM compris.
export function getDepartments(geojson) {
  const departments = geojson.features.filter(
    feature => !NON_DEPARTMENT_CODES.has(feature.properties.code)
  );

  if (departments.length !== 101) {
    throw new Error(
      `Nombre de départements incorrect : ${departments.length}`
    );
  }

  return {
    type: "FeatureCollection",
    features: departments,
  };
}

// ============================================
// 5. RÉCUPÉRATION DES DROM
// ============================================

export function getDROM(geojson) {
  return {
    type: "FeatureCollection",
    features: geojson.features.filter(
      feature => DROM_CODES.has(feature.properties.code)
    ),
  };
}

// ============================================
// 6. RÉCUPÉRATION DES COM
// ============================================

export function getCOM(geojson) {
  return {
    type: "FeatureCollection",
    features: geojson.features.filter(
      feature => COM_CODES.has(feature.properties.code)
    ),
  };
}

// ============================================
// 7. RÉCUPÉRATION DES AUTRES TERRITOIRES
// ============================================

export function getOtherTerritories(geojson) {
  return {
    type: "FeatureCollection",
    features: geojson.features.filter(
      feature => OTHER_TERRITORY_CODES.has(feature.properties.code)
    ),
  };
}