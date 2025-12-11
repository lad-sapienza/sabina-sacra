// LegendFilter.js
import React, { useCallback, useEffect, useMemo, useState } from "react";

/** ===========================================================
 *  Gestore globale dei filtri (tempo + categoria) per layer
 *  ===========================================================
 *
 *  window.__atlasFilters: {
 *    [layerId]: { time: expr | null, category: expr | null }
 *  }
 *
 *  window.__applyAtlasFilters(layerId):
 *    - combina time + category in un unico filtro
 *    - chiama map.setFilter(layerId, combined)
 */
if (typeof window !== "undefined") {
  if (!window.__atlasFilters) {
    window.__atlasFilters = {};
  }

  if (!window.__applyAtlasFilters) {
    window.__applyAtlasFilters = (layerId) => {
      const map = window.__atlasMap;
      if (!map) return;

      const entry = window.__atlasFilters[layerId] || {};
      const { time, category } = entry;

      let combined = null;
      if (time && category) {
        combined = ["all", time, category];
      } else {
        combined = time || category || null; // se entrambi null → nessun filtro
      }

      try {
        map.setFilter(layerId, combined);
      } catch (e) {
        // opzionale: log silenzioso
        // console.warn("applyAtlasFilters error", layerId, e);
      }
    };
  }
}

/** Gruppi legenda: icona + lista valori ammessi in "caratteristica_di_dettaglio" */
const GROUPS = [
  {
    key: "chiesa",
    icon: "/images/icons/chiesa.png",
    title:
      "Chiesa\nPieve\nBasilica cristiana\nCappella\nStruttura sacra cristiana\nCollegiata",
    values: [
      "chiesa",
      "pieve",
      "basilica cristiana",
      "cappella",
      "struttura sacra cristiana",
      "collegiata",
    ],
  },
  {
    key: "monastero",
    icon: "/images/icons/monastero.png",
    title:
      "Monastero\nMonastero con eremo\nAbbazia\nEremo\nOratorio\nConvento\nSeminario",
    values: [
      "monastero",
      "monastero con eremo",
      "abbazia",
      "eremo",
      "oratorio",
      "convento",
      "seminario",
    ],
  },
  {
    key: "cattedrale",
    icon: "/images/icons/cattedrale.png",
    title: "Cattedrale\nConcattedrale",
    values: ["cattedrale", "concattedrale"],
  },
  {
    key: "materiale",
    icon: "/images/icons/materiale.png",
    title: "Area di frammenti fittili\nMateriale erratico",
    values: ["area di frammenti fittili", "materiale erratico"],
  },
  {
    key: "funerary",
    icon: "/images/icons/funerary.png",
    title:
      "Cimitero\nNecropoli\nArea a destinazione funeraria (generica)\nStruttura funeraria\nArea a destinazione funeraria",
    values: [
      "cimitero",
      "necropoli",
      "area a destinazione funeraria (generica)",
      "struttura funeraria",
      "area a destinazione funeraria",
    ],
  },
  {
    key: "catacomba",
    icon: "/images/icons/catacomba.png",
    title: "Catacomba",
    values: ["catacomba"],
  },
  {
    key: "deposito",
    icon: "/images/icons/deposito.png",
    title: "Deposito votivo/cultuale",
    values: ["deposito votivo/cultuale"],
  },
  {
    key: "santuario",
    icon: "/images/icons/santuario.png",
    title: "Santuario (cristiano)",
    values: ["santuario (cristiano)"],
  },
  {
    key: "monumento",
    icon: "/images/icons/monumento.png",
    title: "Monumento commemorativo\nTarga celebrativa\nMuseo",
    values: ["monumento commemorativo", "targa celebrativa", "museo"],
  },
  {
    key: "tempio",
    icon: "/images/icons/tempio.png",
    title:
      "Struttura sacra pagana\nSantuario (pagano)\nMateriali a soggetto sacro pagano\nTempio",
    values: [
      "struttura sacra pagana",
      "santuario (pagano)",
      "materiali a soggetto sacro pagano",
      "tempio",
    ],
  },
  {
    key: "grotta",
    icon: "/images/icons/grotta.png",
    title: "Grotta o riparo",
    values: ["grotta o riparo"],
  },
  {
    key: "castello",
    icon: "/images/icons/castello.png",
    title: "Castello",
    values: ["castello"],
  },
  {
    key: "sinagoga",
    icon: "/images/icons/sinagoga.png",
    title: "Sinagoga",
    values: ["sinagoga"],
  },
  {
    key: "fortificazione",
    icon: "/images/icons/fortificazione.png",
    title: "Fortificazione",
    values: ["fortificazione"],
  },
  {
    key: "tomba",
    icon: "/images/icons/tomba.png",
    title: "Tomba monumentale",
    values: ["tomba monumentale"],
  },
  {
    key: "somm",
    icon: "/images/icons/somm.png",
    title: "Insediamento di sommità",
    values: ["insediamento di sommità"],
  },
  {
    key: "ponte",
    icon: "/images/icons/ponte.png",
    title: "Ponte",
    values: ["ponte"],
  },
  {
    key: "strada",
    icon: "/images/icons/strada.png",
    title: "Tratto stradale",
    values: ["tratto stradale"],
  },
  {
    key: "villa",
    icon: "/images/icons/villa.png",
    title: "Villa",
    values: ["villa"],
  },
  {
    key: "insediamento",
    icon: "/images/icons/insediamento.png",
    title: "Insediamento",
    values: ["insediamento"],
  },
];

/** Riduce i gruppi selezionati alla lista unica dei valori da passare al filtro */
function valuesFromKeys(keys) {
  const set = new Set();
  for (const g of GROUPS) {
    if (keys.has(g.key)) {
      g.values.forEach((v) => set.add(v.toLowerCase()));
    }
  }
  return Array.from(set);
}

export default function LegendFilter() {
  const [open, setOpen] = useState(true);
  const [active, setActive] = useState(() => new Set()); // chiavi selezionate

  const selectedValues = useMemo(() => valuesFromKeys(active), [active]);

  /** Applica/riapplica il pezzo di filtro "categoria" ai layer dei monumenti
   *  (la combinazione finale tempo+categoria è gestita da __applyAtlasFilters)
   */
  const applyFilter = useCallback(() => {
    if (typeof window === "undefined") return;
    const map = window.__atlasMap;
    if (!map) return;

    const layers = ["monumenti_saras", "monumenti_sa"];

    // Se niente selezionato → nessun filtro di categoria
    let categoryExpr = null;
    if (selectedValues.length) {
      categoryExpr = [
        "match",
        ["downcase", ["coalesce", ["get", "caratteristica_di_dettaglio"], ""]],
        selectedValues,
        true,
        false,
      ];
    }

    layers.forEach((id) => {
      if (!window.__atlasFilters[id]) {
        window.__atlasFilters[id] = { time: null, category: null };
      }

      // aggiorna SOLO il pezzo "category" per questo layer
      window.__atlasFilters[id].category = categoryExpr;

      // combina tempo + categoria e applica
      if (typeof window.__applyAtlasFilters === "function") {
        window.__applyAtlasFilters(id);
      } else {
        // fallback se per qualche motivo il gestore globale non esistesse
        map.setFilter(id, categoryExpr);
      }
    });
  }, [selectedValues]);

  // Re-applica il filtro quando cambia selezione
  useEffect(() => {
    applyFilter();
  }, [applyFilter]);

  const toggleKey = (key) => {
    setActive((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const clearAll = () => setActive(new Set());

  return (
    <div className="legend-filter">
      <button
        className="btn w-100 text-white py-1"
        style={{ backgroundColor: "#990033" }}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        Legenda {open ? "▼" : "▲"}
      </button>

      {open && (
        <div className="bg-white bg-opacity-75 rounded shadow-sm p-2 mt-1">
          <div className="d-flex justify-content-between align-items-center mb-2">
            <small className="text-muted">
              {active.size ? `${active.size} filtri attivi` : "Nessun filtro attivo"}
            </small>
            {active.size > 0 && (
              <button className="btn btn-sm btn-outline-secondary" onClick={clearAll}>
                Pulisci filtri
              </button>
            )}
          </div>

          <div className="legend-icons">
            {GROUPS.map((g) => (
              <button
                key={g.key}
                className={`legend-icon ${active.has(g.key) ? "is-active" : ""}`}
                type="button"
                onClick={() => toggleKey(g.key)}
                data-title={g.title}
                aria-pressed={active.has(g.key)}
                title={g.title.replace(/\n/g, " • ")}
              >
                <img src={g.icon} alt={g.key} />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
