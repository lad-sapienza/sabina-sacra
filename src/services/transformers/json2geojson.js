/**
 * Converte un array JSON in una GeoJSON FeatureCollection, usando il campo `geoDataField`.
 *
 * - Se `rows` non è un array, restituisce una FeatureCollection vuota.
 * - Supporta i seguenti formati nel campo `geoDataField`:
 *   - geometria GeoJSON completa: { type: string, coordinates: [lng, lat] }
 *   - oggetto con `coordinates: [lng, lat]`
 *   - array di coordinate: [lng, lat]
 * - Scarta le righe che non contengono una geometria valida.
 * - Rimuove il campo `geoDataField` dalle `properties` di ogni feature.
 *
 * @param {Array<Object>} rows - Array di record sorgente.
 * @param {string} geoDataField - Nome del campo che contiene i dati geografici.
 * @returns {{ type: "FeatureCollection", features: Array<Object> }} GeoJSON FeatureCollection.
 */
const json2geojson = (rows, geoDataField) => {
  if (!Array.isArray(rows)) return { type: "FeatureCollection", features: [] };

  const features = rows
    .filter((r) => r && r[geoDataField])
    .map((r) => {
      const g = r[geoDataField];
      let geometry = null;

      // Caso 1: già un oggetto GeoJSON valido
      if (g && typeof g.type === "string" && Array.isArray(g.coordinates)) {
        geometry = g;
      }
      // Caso 2: oggetto con {coordinates:[lng,lat]}
      else if (
        g &&
        Array.isArray(g.coordinates) &&
        g.coordinates.length === 2 &&
        typeof g.coordinates[0] === "number" &&
        typeof g.coordinates[1] === "number"
      ) {
        geometry = { type: "Point", coordinates: [g.coordinates[0], g.coordinates[1]] };
      }
      // Caso 3: array [lng,lat]
      else if (
        Array.isArray(g) &&
        g.length === 2 &&
        typeof g[0] === "number" &&
        typeof g[1] === "number"
      ) {
        geometry = { type: "Point", coordinates: [g[0], g[1]] };
      }

      if (!geometry) return null;

      // togli il campo geometria dalle proprietà
      const { [geoDataField]: _omit, ...props } = r;

      return {
        type: "Feature",
        properties: props,
        geometry,
      };
    })
    .filter(Boolean);

  return { type: "FeatureCollection", features };
};

export default json2geojson;
