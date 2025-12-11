// src/usr/components/atlante_icons.js

// elenco base (una sola volta)
const BASE = {
  chiesa: "/images/icons/chiesa.png",
  monastero: "/images/icons/monastero.png",
  cattedrale: "/images/icons/cattedrale.png",
  materiale: "/images/icons/materiale.png",
  funerary: "/images/icons/funerary.png",
  catacomba: "/images/icons/catacomba.png",
  deposito: "/images/icons/deposito.png",
  santuario: "/images/icons/santuario.png",
  monumento: "/images/icons/monumento.png",
  tempio: "/images/icons/tempio.png",
  grotta: "/images/icons/grotta.png",
  castello: "/images/icons/castello.png",
  sinagoga: "/images/icons/sinagoga.png",
  fortificazione: "/images/icons/fortificazione.png",
  tomba: "/images/icons/tomba.png",
  somm: "/images/icons/somm.png",
  ponte: "/images/icons/ponte.png",
  strada: "/images/icons/strada.png",
  villa: "/images/icons/villa.png",
  insediamento: "/images/icons/insediamento.png",
  altro: "/images/icons/altro.png",
};

// mapping caratteristica -> chiave base
const MAP_DETAIL_TO_BASEKEY = {
  "chiesa": "chiesa",
  "pieve": "chiesa",
  "basilica cristiana": "chiesa",
  "cappella": "chiesa",
  "struttura sacra cristiana": "chiesa",
  "collegiata": "chiesa",

  "monastero": "monastero",
  "monastero con eremo": "monastero",
  "abbazia": "monastero",
  "eremo": "monastero",
  "oratorio": "monastero",
  "convento": "monastero",
  "seminario": "monastero",

  "cattedrale": "cattedrale",
  "concattedrale": "cattedrale",

  "area di frammenti fittili": "materiale",
  "materiale erratico": "materiale",

  "cimitero": "funerary",
  "necropoli": "funerary",
  "area a destinazione funeraria (generica)": "funerary",
  "struttura funeraria": "funerary",
  "area a destinazione funeraria": "funerary",

  "catacomba": "catacomba",
  "deposito votivo/cultuale": "deposito",
  "santuario (cristiano)": "santuario",

  "monumento commemorativo": "monumento",
  "targa celebrativa": "monumento",
  "museo": "monumento",

  "struttura sacra pagana": "tempio",
  "santuario (pagano)": "tempio",
  "materiali a soggetto sacro pagano": "tempio",
  "tempio": "tempio",

  "grotta o riparo": "grotta",
  "castello": "castello",
  "sinagoga": "sinagoga",
  "fortificazione": "fortificazione",
  "tomba monumentale": "tomba",
  "insediamento di sommità": "somm",
  "ponte": "ponte",
  "tratto stradale": "strada",
  "villa": "villa",
  "insediamento": "insediamento",
};

// helper: genera set icone con ring integrato
function makeIconSet(suffix, ringColor) {
  const out = {};
  Object.entries(BASE).forEach(([k, src]) => {
    out[`${k}_${suffix}`] = { src, ringColor, ringWidth: 3, ringPadding: 6, size: 32 };
  });
  return out;
}

// helper: espressione icon-image per un dato suffix (usa MAP_DETAIL_TO_BASEKEY)
function makeIconImageExpr(suffix) {
  const arr = ["match", ["downcase", ["coalesce", ["get", "caratteristica_di_dettaglio"], ""]]];
  Object.entries(MAP_DETAIL_TO_BASEKEY).forEach(([detail, baseKey]) => {
    arr.push(detail, `${baseKey}_${suffix}`);
  });
  arr.push(`altro_${suffix}`); // fallback
  return arr;
}

// Esporta i due set + espressioni
export const ICONS_SARAS = makeIconSet("saras", "#990033");
export const ICONS_SA    = makeIconSet("sa",    "#0d6efd");

export const ICON_IMAGE_EXPR_SARAS = makeIconImageExpr("saras");
export const ICON_IMAGE_EXPR_SA    = makeIconImageExpr("sa");

// Zoom & dimensioni (icone un po' più grandi)
export const MIN_ZOOM = 8;
export const ICON_SIZE_EXPR = [
  "interpolate", ["linear"], ["zoom"],
  5,  0.55,
  8,  0.9,
  12, 1.35,
  17, 1.85
];
export const ICON_OPACITY_EXPR = [
  "interpolate", ["linear"], ["zoom"],
  4,  0.00, 
  5.5,0.35,
  7,  0.75,
  9,  1.00
];