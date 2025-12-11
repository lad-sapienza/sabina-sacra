// /src/modules/graph/timebar.js
import React, {
  useEffect,
  useRef,
  useState,
  useCallback
} from "react";
import "../../usr/layout/timebar.css";

/** ===========================================================
 *  Gestore globale dei filtri (tempo + categoria) per layer
 *  (condiviso con LegendFilter)
 *  ===========================================================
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
        combined = time || category || null;
      }

      try {
        map.setFilter(layerId, combined);
      } catch (e) {
        // opzionale: log
      }
    };
  }
}

/** Periodi storici per tacche + segmenti colorati */
const PERIODS = [
  {
    key: "neolitico",
    label: "Neolitico",
    short: "N",
    start: -6000,
    end: -3500,
    color: "#f6b26b" // arancione tenue
  },
  {
    key: "rame",
    label: "Età del Rame",
    short: "R",
    start: -3500,
    end: -2200,
    color: "#c5e0b4" // verde pastello
  },
  {
    key: "bronzo",
    label: "Età del Bronzo",
    short: "B",
    start: -2200,
    end: -950,
    color: "#ffe699" // giallo chiaro
  },
  {
    key: "ferro",
    label: "Prima età del Ferro",
    short: "F",
    start: -950,
    end: -753,
    color: "#bdd7ee" // azzurro tenue
  },
  {
    key: "romana",
    label: "Età romana",
    short: "Ro",
    start: -753,
    end: 476,
    color: "#e2b8e9" // lilla chiaro
  },
  {
    key: "medievale",
    label: "Età medievale",
    short: "M",
    start: 476,
    end: 1492,
    color: "#f8cbad" // beige
  },
  {
    key: "rinascimento",
    label: "Rinascimento",
    short: "Ri",
    start: 1492,
    end: 1600,
    color: "#d9ead3" // verde molto chiaro
  },
  {
    key: "moderna",
    label: "Età moderna",
    short: "Mo",
    start: 1600,
    end: 1789,
    color: "#cfe2f3" // azzurro molto chiaro
  },
  {
    key: "contemporanea",
    label: "Età contemporanea",
    short: "C",
    start: 1789,
    end: 2000,
    color: "#f4cccc", // rosa chiaro
    showTick: false   // niente etichetta sulla barra
  }
];

const clamp = (v, min, max) => Math.min(Math.max(v, min), max);

export default function Timebar({
  title = "Periodo",
  domain = [-6000, 2000],
  initial = null,       // se null → range completo
  step = 1,
  targets = [],
  fields = [],
  mode = "interval",
  orientation = "horizontal",
  height = 220
}) {
  // Range iniziale: se initial non è passato → usa l’intero dominio
  const [range, setRange] = useState(() => {
    const loInit =
      initial && initial[0] != null ? initial[0] : domain[0];
    const hiInit =
      initial && initial[1] != null ? initial[1] : domain[1];
    return [
      clamp(loInit, domain[0], domain[1]),
      clamp(hiInit, domain[0], domain[1])
    ];
  });

  const activeThumbRef = useRef(null);
  const mapRef = useRef(null);
  const unsubRef = useRef(() => {});

  const [lo, hi] = range;

  const pct = (v) =>
    ((v - domain[0]) / (domain[1] - domain[0])) * 100;

  const setMin = useCallback(
    (v) => {
      setRange(([loPrev, hiPrev]) => [
        clamp(v, domain[0], hiPrev),
        hiPrev
      ]);
    },
    [domain]
  );

  const setMax = useCallback(
    (v) => {
      setRange(([loPrev, hiPrev]) => [
        loPrev,
        clamp(v, loPrev, domain[1])
      ]);
    },
    [domain]
  );

  // ---- Map helpers ----
  const getMap = useCallback(() => {
    if (mapRef.current) return mapRef.current;
    const m =
      typeof window !== "undefined" ? window.__atlasMap : null;
    if (m && typeof m.getLayer === "function") {
      mapRef.current = m;
      return m;
    }
    return null;
  }, []);

  const targetsReady = useCallback(() => {
    const map = getMap();
    if (!map) return false;
    return targets.every((id) => !!map.getLayer(id));
  }, [getMap, targets]);

  const buildNumericFilter = useCallback(
    (loVal, hiVal) => {
      const condFor = (field) => [
        "all",
        [
          ">=",
          ["to-number", ["coalesce", ["get", field], -9999999]],
          loVal
        ],
        [
          "<=",
          ["to-number", ["coalesce", ["get", field], 9999999]],
          hiVal
        ]
      ];

      if (fields.length === 1) return condFor(fields[0]);

      if (fields.length >= 2) {
        return ["any", condFor(fields[0]), condFor(fields[1])];
      }

      return true;
    },
    [fields]
  );

  const applyFilter = useCallback(() => {
    const map = getMap();
    if (!map || !targets?.length || !targetsReady()) return;
    const [loVal, hiVal] = range;
    const expr = buildNumericFilter(loVal, hiVal);

    targets.forEach((layerId) => {
      if (typeof window !== "undefined") {
        if (!window.__atlasFilters[layerId]) {
          window.__atlasFilters[layerId] = {
            time: null,
            category: null
          };
        }

        window.__atlasFilters[layerId].time = expr;

        if (typeof window.__applyAtlasFilters === "function") {
          window.__applyAtlasFilters(layerId);
          return;
        }
      }

      try {
        map.setFilter(layerId, expr);
      } catch {}
    });
  }, [getMap, targets, targetsReady, range, buildNumericFilter]);

  // init + re-apply su styledata/sourcedata
  useEffect(() => {
    let cancelled = false;
    const tryInit = () => {
      if (cancelled) return;
      const map = getMap();
      if (!map) {
        setTimeout(tryInit, 60);
        return;
      }

      const onStyleData = () => {
        if (targetsReady()) applyFilter();
      };
      map.on("styledata", onStyleData);
      map.on("sourcedata", onStyleData);
      if (targetsReady()) applyFilter();

      unsubRef.current = () => {
        try {
          map.off("styledata", onStyleData);
          map.off("sourcedata", onStyleData);
        } catch {}
      };
    };
    tryInit();
    return () => {
      cancelled = true;
      unsubRef.current?.();
    };
  }, [getMap, targetsReady, applyFilter]);

  useEffect(() => {
    applyFilter();
  }, [range, applyFilter]);

  // props per gli input range
  const minInputProps = {
    type: "range",
    min: domain[0],
    max: domain[1],
    step,
    value: lo,
    onInput: (e) => setMin(Number(e.target.value)),
    onChange: (e) => setMin(Number(e.target.value)),
    onMouseDown: () => (activeThumbRef.current = "min"),
    onTouchStart: () => (activeThumbRef.current = "min"),
    name: "min",
    className: `timebar-input timebar-input-${orientation}`,
    style: {
      zIndex: activeThumbRef.current === "min" ? 4 : 3
    }
  };

  const maxInputProps = {
    type: "range",
    min: domain[0],
    max: domain[1],
    step,
    value: hi,
    onInput: (e) => setMax(Number(e.target.value)),
    onChange: (e) => setMax(Number(e.target.value)),
    onMouseDown: () => (activeThumbRef.current = "max"),
    onTouchStart: () => (activeThumbRef.current = "max"),
    name: "max",
    className: `timebar-input timebar-input-${orientation}`,
    style: {
      zIndex: activeThumbRef.current === "max" ? 4 : 3
    }
  };

  const fillStyle =
    orientation === "vertical"
      ? {
          bottom: `${pct(lo)}%`,
          height: `${pct(hi) - pct(lo)}%`
        }
      : {
          left: `${pct(lo)}%`,
          width: `${pct(hi) - pct(lo)}%`
        };

  const visiblePeriods = PERIODS.filter(
    (p) => p.end > domain[0] && p.start < domain[1]
  );

  return (
    <div
      className={`timebar card shadow-sm timebar-${orientation}`}
    >
      <div className="card-body p-2">
        {title && (
          <div className="timebar-title text-center mb-2">
            {title}
          </div>
        )}

        <div
          className={`timebar-track-wrap timebar-track-wrap-${orientation}`}
          style={
            orientation === "vertical"
              ? { "--timebar-height": `${height}px` }
              : undefined
          }
        >
          <div
            className={`timebar-track timebar-track-${orientation}`}
          >
            {/* Segmenti colorati per i periodi (sfondo) */}
            {orientation === "vertical" && (
              <div className="timebar-track-zones">
                {visiblePeriods.map((p) => {
                  const start = clamp(
                    p.start,
                    domain[0],
                    domain[1]
                  );
                  const end = clamp(
                    p.end,
                    domain[0],
                    domain[1]
                  );
                  const startPct = pct(start);
                  const endPct = pct(end);
                  const h = endPct - startPct;
                  if (h <= 0) return null;
                  return (
                    <div
                      key={p.key}
                      className="timebar-zone"
                      style={{
                        bottom: `${startPct}%`,
                        height: `${h}%`,
                        backgroundColor: p.color
                      }}
                    />
                  );
                })}
              </div>
            )}

            {/* Range selezionato (trasparente, serve solo per la logica) */}
            <div
              className={`timebar-range-fill timebar-range-fill-${orientation}`}
              style={fillStyle}
            />
          </div>

          {/* Tacche laterali con iniziale + tooltip, alternate L/R */}
          {orientation === "vertical" && (
            <div className="timebar-period-ticks">
              {visiblePeriods.map((p, idx) => {
                if (p.showTick === false) return null;

                const mid =
                  (clamp(p.start, domain[0], domain[1]) +
                    clamp(p.end, domain[0], domain[1])) /
                  2;
                const midPct = pct(mid);

                const sideClass =
                  idx % 2 === 0
                    ? "timebar-period-tick-left"
                    : "timebar-period-tick-right";

                return (
                  <div
                    key={p.key}
                    className={`timebar-period-tick ${sideClass}`}
                    style={{ bottom: `${midPct}%` }}
                    title={p.label}
                  >
                    <span className="timebar-period-tick-line" />
                    <span className="timebar-period-tick-label">
                      {p.short}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Slider doppi */}
          <input {...minInputProps} />
          <input {...maxInputProps} />
        </div>

        <div className="timebar-values d-flex justify-content-between align-items-center mt-2 small text-muted">
          <span>
            Min:{" "}
            <span className="badge bg-light text-dark border border-light-subtle">
              {lo}
            </span>
          </span>
          <span>
            Max:{" "}
            <span className="badge bg-light text-dark border border-light-subtle">
              {hi}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
