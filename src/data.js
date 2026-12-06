
const GEOJSON_URL = "/data/france_departements.geojson";

// Les 5 départements et régions d'outre-mer (DROM)
const DROM_CODES = new Set([
  "971", // Guadeloupe
  "972", // Martinique
  "973", // Guyane
  "974", // La Réunion
  "976", // Mayotte
]);

// Les 5 collectivités d'outre-mer (COM)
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

// Tous les territoires qui ne sont pas des départements
const NON_DEPARTMENT_CODES = new Set([
  ...COM_CODES,
  ...OTHER_TERRITORY_CODES,
]);

// Correction des noms mal encodés
function fixEncoding(value) {
  if (typeof value !== "string") return value;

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

// Chargement et préparation de toutes les données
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

  const territories = geojson.features.map(feature => ({
    ...feature,
    properties: {
      ...feature.properties,
      code: String(feature.properties.code),
      nom: fixEncoding(feature.properties.nom),
      nom: fixEncoding(feature.properties.nom).replace("ÃŽle", "Île"),
    },
  }));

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

// Récupération des 101 départements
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

// Récupération des 5 DROM
export function getDROM(geojson) {
  return {
    type: "FeatureCollection",
    features: geojson.features.filter(
      feature => DROM_CODES.has(feature.properties.code)
    ),
  };
}

// Récupération des 8 autres territoires
export function getOtherTerritories(geojson) {
  return {
    type: "FeatureCollection",
    features: geojson.features.filter(
      feature => OTHER_TERRITORY_CODES.has(feature.properties.code)
    ),
  };
}

// Récupération des 5 collectivités d'outre-mer (COM)
export function getCOM(geojson) {
  return {
    type: "FeatureCollection",
    features: geojson.features.filter(
      feature => COM_CODES.has(feature.properties.code)
    ),
  };
}
