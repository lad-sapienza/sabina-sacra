// ./src/modules/maps/maplibre/vectorLayerLibre.js
import React, { useState, useEffect, useCallback } from "react"
import { Source, Layer, useMap } from "@vis.gl/react-maplibre"
import PropTypes from "prop-types"
import * as bbox from "geojson-bbox"
import getDataFromSource from "../../../services/getDataFromSource"
import sourcePropTypes from "../../../services/sourcePropTypes"
import fieldsPropTypes from "../../../services/fieldsPropTypes"
import plain2maplibre from "../../../services/transformers/plain2maplibre"
import { withPrefix } from "gatsby"

const IMG_CACHE = new Map();    // cacheKey -> { bitmap, ratio }
const IMG_INFLIGHT = new Map(); // cacheKey -> Promise


/**
 * VectorLayerLibre component renders a vector layer on a map using GeoJSON data.
 *
 * @param {Object} props
 * @param {Object} props.source
 * @param {string} props.name
 * @param {string} props.popupTemplate
 * @param {boolean} props.checked
 * @param {boolean} props.fitToContent
 * @param {Object} props.style
 * @param {Array} props.searchInFields
 * @param {Object} props.filter
 * @param {Object} props.images - { [iconName]: string | { src, sdf?, pixelRatio? } }
 */
const VectorLayerLibre = ({
  source,
  style = {},
  name,
  searchInFields,
  fitToContent,
  checked,
  popupTemplate,
  filter,
  images, // NEW: icone custom
}) => {
  const [geojsonData, setGeojson] = useState(null)
  const [error, setError] = useState(null)
  const { current: mapRef } = useMap() // MapRef (non la MaplibreMap direttamente)

  // Inietta metadati nello style (usati da LayerControl / popup)
  style.metadata = {
    ...style.metadata,
    label: name,
    searchInFields,
    popupTemplate,
  }

  // Applica visibilità iniziale
  if (checked === false) {
    style.layout = {
      ...style.layout,
      visibility: "none",
    }
  }

  /**
   * Helper per ottenere in sicurezza la MaplibreMap dal MapRef
   */
  const getMapObj = useCallback(() => {
    try {
      return mapRef?.getMap?.() || null
    } catch {
      return null
    }
  }, [mapRef])

  /**
   * NEW: Aggiunge/ri-aggiunge immagini custom allo style corrente
   * (le immagini vanno reiniettate quando cambia lo style)
   */
// in cima al file (se non li hai già)
const IMG_CACHE = new Map();    // url -> { bitmap, ratio }
const IMG_INFLIGHT = new Map(); // url -> Promise<void>

const addCustomImages = useCallback(async () => {
  if (!images) return;
  const map = getMapObj();
  if (!map) return;

  const entries = Object.entries(images).map(([name, def]) => {
    if (typeof def === "string") return [name, { src: def }];
    return [name, def || {}];
  });

  // carica, ripulisce, aggiunge ring e normalizza
  const loadProcessed = async (url, opts) => {
    const basePx = Number.isFinite(opts.size) ? Math.max(8, opts.size) : 32;
    const maxPR  = Number.isFinite(opts.maxPixelRatio) ? Math.max(1, opts.maxPixelRatio) : 4;
    const ring   = opts.ringColor ? String(opts.ringColor).toLowerCase() : "";
    const rw     = Number.isFinite(opts.ringWidth) ? opts.ringWidth : 3;
    const rp     = Number.isFinite(opts.ringPadding) ? opts.ringPadding : 5;
    const rmWB   = opts.removeWhiteBG !== false; // default ON

    // la cache include i parametri che cambiano la bitmap
    const cacheKey = `${url}|bp=${basePx}|mpr=${maxPR}|ring=${ring}|rw=${rw}|rp=${rp}|rmwb=${rmWB}`;

    if (IMG_CACHE.has(cacheKey)) return IMG_CACHE.get(cacheKey);
    if (IMG_INFLIGHT.has(cacheKey)) return IMG_INFLIGHT.get(cacheKey);

    const p = (async () => {
      const res = await fetch(url);
      const blob = await res.blob();
      const raw = await createImageBitmap(blob);

      // sizing
      const maxDim = Math.max(raw.width, raw.height);
      let ratio = Math.ceil(maxDim / basePx);
      ratio = Math.min(Math.max(ratio, 1), maxPR);

      const targetMax = basePx * ratio;
      const scale = targetMax / maxDim;
      const W = Math.max(1, Math.round(raw.width * scale));
      const H = Math.max(1, Math.round(raw.height * scale));

      // canvas per elaborazione
      const pad = Math.max(0, rp); // padding ring
      const cw = W + pad * 2;
      const ch = H + pad * 2;
      const cx = Math.floor(cw / 2);
      const cy = Math.floor(ch / 2);

      const canvas = document.createElement("canvas");
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingQuality = "high";

      // disegna l'immagine scalata e centrata
      ctx.drawImage(raw, pad, pad, W, H);
      raw.close?.();

      // elimina bianco (tolleranza)
      if (rmWB) {
        const tol = Number.isFinite(opts.bgTolerance) ? opts.bgTolerance : 18;
        const data = ctx.getImageData(0, 0, cw, ch);
        const px = data.data;
        for (let i = 0; i < px.length; i += 4) {
          const r = px[i], g = px[i + 1], b = px[i + 2];
          if (r >= 255 - tol && g >= 255 - tol && b >= 255 - tol) {
            px[i + 3] = 0;
          }
        }
        ctx.putImageData(data, 0, 0);
      }

      // ring (solo bordo) se richiesto
      if (ring) {
        ctx.save();
        ctx.beginPath();
        const R = Math.max(W, H) / 2 + pad - rw / 2;
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.strokeStyle = ring;
        ctx.lineWidth = rw;
        ctx.stroke();
        ctx.restore();
      }

      // bitmap finale
      const bmp = await createImageBitmap(canvas);

      // mantieni la dimensione “percepita” ≈ basePx: pixelRatio compensa il padding
      const scaleDueToPadding = cw / W; // >1 se c'è padding
      const effectiveRatio = ratio * scaleDueToPadding;

      const out = { bitmap: bmp, ratio: effectiveRatio };
      IMG_CACHE.set(cacheKey, out);
      return out;
    })();

    IMG_INFLIGHT.set(cacheKey, p);
    try {
      const val = await p;
      return val;
    } finally {
      IMG_INFLIGHT.delete(cacheKey);
    }
  };

  for (const [name, opts] of entries) {
    try {
      const src = opts.src || "";
      if (!src) continue;
      if (map.hasImage(name)) continue;

      const url = src.startsWith("http") || src.startsWith("data:") ? src : withPrefix(src);
      const processed = await loadProcessed(url, opts);

      if (!map.hasImage(name)) {
        map.addImage(name, processed.bitmap, {
          sdf: !!opts.sdf,
          pixelRatio: processed.ratio,
        });
      }
    } catch (err) {
      console.warn(`[VectorLayerLibre] Impossibile caricare icona "${name}"`, err);
    }
  }
}, [images, getMapObj]);

  /**
   * Aggiorna stile/filtri del layer quando cambia lo style della mappa
   * + re-inietta le icone custom
   */
  const updateLayerStyle = useCallback(() => {
    const mapInstance = getMapObj()
    if (!mapInstance) return

    const onStyleData = () => {
      const layer = mapInstance.getLayer(style.id)
      if (!layer) return

      // Layout: usa il MapRef.getMap() (come richiesto)
      if (style.layout) {
        Object.keys(style.layout).forEach(key => {
          const map = getMapObj()
          if (map) {
            map.setLayoutProperty(style.id, key, style.layout[key])
          }
        })
      }

      // Paint
      if (style.paint) {
        Object.keys(style.paint).forEach(key => {
          mapInstance.setPaintProperty(style.id, key, style.paint[key])
        })
      }

      // Metadati layer (usati da LayerControl / popup)
      layer.metadata = {
        ...layer.metadata,
        ...style.metadata,
      }

      // Reinietta filtro se definito
      if (filter) {
        try {
          const mFilter = plain2maplibre(filter.conn, filter.inputs)
          const map = getMapObj()
          if (map) map.setFilter(style.id, mFilter)
        } catch (e) {
          // noop
        }
      }

      // Reinietta icone custom
      addCustomImages()
    }

    // Esegue subito e si sottoscrive per futuri reload di style
    onStyleData()
    mapInstance.on("styledata", onStyleData)

    return () => {
      mapInstance.off("styledata", onStyleData)
    }
  }, [style, filter, addCustomImages, getMapObj])

  /**
   * Fit ai bounds del GeoJSON se richiesto
   */
  const fitLayerToBounds = useCallback(() => {
    if (!geojsonData || !fitToContent) return
    const map = getMapObj()
    if (!map) return

    const [minLng, minLat, maxLng, maxLat] = bbox(geojsonData)
    map.fitBounds(
      [
        [minLng, minLat],
        [maxLng, maxLat],
      ],
      { padding: 20 },
    )
  }, [geojsonData, fitToContent, getMapObj])

  /**
   * Primo mount / cambi stile
   */
  useEffect(() => {
    const cleanup = updateLayerStyle()
    fitLayerToBounds()
    return cleanup
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [updateLayerStyle, fitLayerToBounds])

  /**
   * Carica dati + tenta subito di iniettare le icone
   */
  useEffect(() => {
    const fetchGeoData = async () => {
      try {
        const geoJSON = await getDataFromSource(source)
        setGeojson(geoJSON)
        await addCustomImages()
        // Applica eventuale filtro iniziale (con getMap dal Ref)
        if (filter) {
          const map = getMapObj()
          if (map) {
            try {
              const mFilter = plain2maplibre(filter.conn, filter.inputs)
              map.setFilter(style.id, mFilter)
            } catch (e) {
              // noop
            }
          }
        }
      } catch (err) {
        console.error("Errore nel caricamento dei dati:", err)
        setError("Errore nel caricamento dei dati")
      }
    }
    if (source) fetchGeoData()
  }, [source, filter, addCustomImages, getMapObj, style.id])

  if (error) return <div>{error}</div>
  if (!geojsonData) return <div>Caricamento dati...</div>

  return (
    <div>
      <Source type="geojson" data={geojsonData}>
        <Layer {...style} />
      </Source>
    </div>
  )
}

VectorLayerLibre.propTypes = {
  source: sourcePropTypes,
  name: PropTypes.string.isRequired,
  popupTemplate: PropTypes.string,
  checked: PropTypes.bool,
  fitToContent: PropTypes.bool,
  style: PropTypes.object,
  searchInFields: fieldsPropTypes,
  filter: PropTypes.any,
  images: PropTypes.objectOf(
    PropTypes.oneOfType([
      PropTypes.string,
      PropTypes.shape({
        src: PropTypes.string.isRequired,
        sdf: PropTypes.bool,
        pixelRatio: PropTypes.number,
      }),
    ]),
  ),
}

export { VectorLayerLibre }
