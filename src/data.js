// ============================================
// GEOQUIZ — DONNÉES GÉOGRAPHIQUES
// ============================================

const GEOJSON_URL = "/data/france_departements.geojson";

const DROM_CODES = new Set(["971", "972", "973", "974", "976"]);
const COM_CODES = new Set(["975", "977", "978", "986", "987"]);
const OTHER_TERRITORY_CODES = new Set(["984", "988", "989"]);
const NON_DEPARTMENT_CODES = new Set([...COM_CODES, ...OTHER_TERRITORY_CODES]);

function fixEncoding(value) {
  if (typeof value !== "string" || !/[ÃÂÅ]/.test(value)) return value;
  try {
    const bytes = Uint8Array.from(value, character => character.charCodeAt(0));
    const corrected = new TextDecoder("utf-8").decode(bytes);
    return corrected.includes("\uFFFD") ? value : corrected;
  } catch {
    return value;
  }
}

export async function loadTerritories() {
  const response = await fetch(GEOJSON_URL);
  if (!response.ok) throw new Error(`Erreur de chargement du GeoJSON : ${response.status}`);
  const geojson = await response.json();
  if (!Array.isArray(geojson.features)) throw new Error("Format GeoJSON invalide.");

  const territories = geojson.features.map(feature => ({
    ...feature,
    properties: {
      ...feature.properties,
      code: String(feature.properties?.code ?? ""),
      nom: fixEncoding(feature.properties?.nom ?? "").replace("ÃŽle", "Île"),
    },
  }));

  if (territories.length !== 109) throw new Error(`Nombre de territoires inattendu : ${territories.length}`);
  return { type: "FeatureCollection", features: territories };
}

export function getDepartments(geojson) {
  const features = geojson.features.filter(feature => !NON_DEPARTMENT_CODES.has(feature.properties.code));
  if (features.length !== 101) throw new Error(`Nombre de départements incorrect : ${features.length}`);
  return { type: "FeatureCollection", features };
}

export function getDROM(geojson) {
  return { type: "FeatureCollection", features: geojson.features.filter(feature => DROM_CODES.has(feature.properties.code)) };
}
export function getCOM(geojson) {
  return { type: "FeatureCollection", features: geojson.features.filter(feature => COM_CODES.has(feature.properties.code)) };
}
export function getOtherTerritories(geojson) {
  return { type: "FeatureCollection", features: geojson.features.filter(feature => OTHER_TERRITORY_CODES.has(feature.properties.code)) };
}
