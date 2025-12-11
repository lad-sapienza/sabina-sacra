import React, { useEffect, useMemo, useState } from "react";
import getDataFromSource from "../../services/getDataFromSource";

function normalizeWikimedia(url){
  if(!url) return null;
  if(url.includes("Special:FilePath/") || url.includes("upload.wikimedia.org/")) return url;
  const dec = (s)=>decodeURIComponent(s||"");
  if(url.includes("/wiki/File:"))       return `https://commons.wikimedia.org/wiki/Special:FilePath/${dec(url.split("/wiki/File:").pop().split(/[?#]/)[0])}`;
  if(url.includes("#/media/File:"))     return `https://commons.wikimedia.org/wiki/Special:FilePath/${dec(url.split("#/media/File:").pop().split(/[?#]/)[0])}`;
  if(url.includes("File:"))             return `https://commons.wikimedia.org/wiki/Special:FilePath/${dec(url.split("File:").pop().split(/[?#]/)[0])}`;
  return url;
}

function initialsAvatar(name=""){
  const t=name.trim(); const p=t.split(/\s+/);
  const initials=(p[0]?.[0]||"").toUpperCase()+(p[1]?.[0]||"").toUpperCase();
  const bg="#e9eef6", fg="#334155";
  const svg=`<svg xmlns='http://www.w3.org/2000/svg' width='112' height='112' viewBox='0 0 112 112'>
    <defs><radialGradient id='g' cx='50%' cy='40%' r='70%'><stop offset='0%' stop-color='#f6fbff'/><stop offset='100%' stop-color='${bg}'/></radialGradient></defs>
    <circle cx='56' cy='56' r='55' fill='url(#g)'/>
    <text x='50%' y='58%' text-anchor='middle' font-family='Inter,Arial' font-size='44' fill='${fg}' font-weight='700'>${initials||"?"}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export default function StemmiList(){
  const [items,setItems]=useState([]);
  const [q,setQ]=useState("");
  const [loading,setLoading]=useState(true);
  const [expanded,setExpanded]=useState(false); // collassata all'avvio

  useEffect(()=>{
    const source={ directus:{
      table:"luogo_di_interesse",
      queryString:"filter[tipologia][_eq]=luogo&fields=id,nome_luogo,stemma,poligoni&limit=-1",
    }};
    (async()=>{
      try{
        const data=await getDataFromSource(source);
        let rows=[];
        if(Array.isArray(data)) rows=data;
        else if(data && Array.isArray(data.data)) rows=data.data;
        else if(data && data.type==="FeatureCollection") rows=(data.features||[]).map(f=>f.properties||{});
        else if(data && typeof data==="object"){const maybe=Object.values(data).find(v=>Array.isArray(v)); rows=maybe||[];}
        const normalized=rows
          .map(r=>({id:r.id, nome_luogo:r.nome_luogo||"", stemma:normalizeWikimedia(r.stemma), poligoni:r.poligoni||null}))
          .filter(r=>r.id && r.nome_luogo)
          .sort((a,b)=>a.nome_luogo.localeCompare(b.nome_luogo));
        setItems(normalized);
      }catch(err){ console.error("[StemmiList] errore fetch:",err); setItems([]); }
      finally{ setLoading(false); }
    })();
  },[]);

  const filtered=useMemo(()=>{
    const s=q.trim().toLowerCase();
    if(!s) return items;
    return items.filter(r=>r.nome_luogo.toLowerCase().includes(s));
  },[items,q]);

  // Evidenzia il bordo del luogo selezionato (usa il source del layer "luoghi_outline")
  const highlightById=(id)=>{
    try{
      const map = typeof window!=="undefined" ? window.__atlasMap : null;
      if(!map) return;

      const baseLayer = map.getLayer("luoghi_outline");
      if(!baseLayer) return;

      const sourceId = baseLayer.source;
      const LYR_ID = "luoghi_outline__highlight";

      const filter = ["==", ["to-string", ["get","id"]], String(id)];

      if(!map.getLayer(LYR_ID)){
        map.addLayer({
          id: LYR_ID,
          type: "line",
          source: sourceId,
          paint: {
            "line-color": "#ff2a6d",
            "line-width": 3.5,
            "line-opacity": 0.95
          },
          filter
        });
      }else{
        map.setFilter(LYR_ID, filter);
        map.setPaintProperty(LYR_ID, "line-opacity", 0.95);
      }

      // portiamo il layer in cima per visibilità
      try{ map.moveLayer(LYR_ID); }catch{}
      // piccolo “flash” (facoltativo): svanisce un filo dopo 1.5s
      setTimeout(()=>{ try{ map.setPaintProperty(LYR_ID,"line-opacity",0.75);}catch{} },1500);
    }catch(err){
      console.warn("[StemmiList] highlight error", err);
    }
  };

  const viewOnMap=(e, geom, id)=>{
    e.preventDefault(); e.stopPropagation();
    const anchor=document.getElementById("atlante");
    if(anchor) anchor.scrollIntoView({behavior:"smooth",block:"start"});

    const fn=typeof window!=="undefined" ? window.__zoomToGeoJSON : null;
    if(typeof fn==="function" && geom && geom.type) fn(geom,{padding:64,duration:600});
    highlightById(id);
  };

  return (
    <section id="icone-luoghi" className={`stemmi-wrapper ${expanded ? "is-expanded" : "is-collapsed"}`}>
      <div className="stemmi-header">
        <div className="d-flex align-items-center gap-2">
          <strong className="me-2">Icone luoghi</strong>
          <div className="input-group input-group-sm" style={{maxWidth:280}}>
            <span className="input-group-text" aria-hidden="true">🔎</span>
            <input
              type="search" className="form-control" placeholder="Cerca luogo…"
              value={q} onChange={(e)=>setQ(e.target.value)} aria-label="Cerca luogo per nome"
            />
          </div>
          <small className="text-muted ms-2">{loading ? "Caricamento…" : `${filtered.length} risultati`}</small>
        </div>
        <button
          type="button" className="btn btn-sm btn-outline-secondary"
          onClick={()=>setExpanded(v=>!v)} aria-expanded={expanded}
          aria-controls="stemmi-grid" title={expanded ? "Comprimi" : "Espandi"}
        >
          {expanded ? "Comprimi ▲" : "Espandi ▼"}
        </button>
      </div>

      <div id="stemmi-grid" className="stemmi-grid">
        {!loading && filtered.map(r=>{
          const href=`/luogo/?tb=luogo_di_interesse&id=${r.id}`;
          const imgSrc=r.stemma || initialsAvatar(r.nome_luogo);
          return (
            <a key={r.id} href={href} className="stemma-card" title={r.nome_luogo}>
              <img
                className="stemma-badge" src={imgSrc} alt={r.nome_luogo || "Stemma"}
                onError={(e)=>{ e.currentTarget.onerror=null; e.currentTarget.src=initialsAvatar(r.nome_luogo); }}
              />
              <div className="stemma-name">{r.nome_luogo || "ND"}</div>
              {r.poligoni && (
                <button
                  type="button" className="map-pin-btn" title="Vedi sulla mappa" aria-label="Vedi sulla mappa"
                  onClick={(ev)=>viewOnMap(ev, r.poligoni, r.id)}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                    <path fill="currentColor" d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7Zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5Z"/>
                  </svg>
                </button>
              )}
            </a>
          );
        })}
        {!loading && filtered.length===0 && (
          <div className="text-muted small px-2 py-1">Nessun luogo corrispondente al filtro.</div>
        )}
      </div>
    </section>
  );
}
