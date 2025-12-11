# Modifiche ai componenti mappa / GeoJSON

## 1. `json2geojson`

Reso più tollerante sull’input:

1a. Se `rows` non è un array, restituisce una `FeatureCollection` vuota invece di lanciare errori.

1b. Le righe che non portano a una geometria valida vengono semplicemente scartate (non producono feature).

1c. Supporta più formati di geometria nel campo `geoDataField` (inclusi linee e poligoni), seguendo la logica:

- **GeoJSON completo**:  
  `{ type: "Point" | "Polygon" | ..., coordinates: [...] }` → viene preso così com’è, quindi linee e poligoni ora passano integri.

- **Oggetto con `coordinates: [lng, lat]`** → viene trasformato in `Point`.

- **Array `[lng, lat]`** → idem, viene trasformato in `Point`.

---

## 2. `plain2maplibre`

Prima:

- Si aspettava sempre che `plain` fosse un array.
- Trasformava l’elenco di condizioni `{ field, operator, value }` in un’espressione MapLibre.
- Se `plain` era `undefined` o `null`, la funzione andava in errore.

Adesso:

- Mantiene la stessa logica quando `plain` è effettivamente un array,
- ma itera su `(plain || [])`, quindi se `plain` manca (o è `null`), restituisce comunque un’espressione valida con solo il connettore (`"all"` / `"any"`), senza rompere la mappa.

---

## 3. `maplibre.js` (componente `MapLibre`)

### 3a. BBox e zoom sulle geometrie

È stata aggiunta la funzione `bboxOfGeometry(geometry)`:

- Accetta qualsiasi `geometry` GeoJSON (`Point`, `LineString`, `Polygon`, `Multi*`).  
- Visita ricorsivamente le coordinate.  
- Restituisce `[[minLng, minLat], [maxLng, maxLat]]` se trova coordinate valide, altrimenti `null`.

Questa utility viene usata per:

- `window.__zoomToGeoJSON` (utility globale),
- click sulla mappa (`onClick`).

### 3b. Esportazione di utility globali

Dentro `onMapLoad`, oltre alle funzioni già presenti, in ambiente browser vengono esposte due utility globali:

- `window.__atlasMap`: riferimento alla mappa, per la gestione esterna (zoom, pan, ecc.).  
- `window.__zoomToGeoJSON(geometry, options?)`: scorciatoia per fare `fitBounds` sul bbox di una geometria GeoJSON, con padding e durata animata di default.

### 3c. Click sulla mappa (popup + zoom intelligente)

Comportamento al click:

- Se la geometria cliccata è un `Point` → comportamento identico a prima: apertura del popup senza modificare lo zoom.
- Se la geometria è una linea o un poligono (`LineString`, `Polygon`, `Multi*`) → calcolo del bbox con `bboxOfGeometry` e `fitBounds` con padding, poi apertura del popup.
- Se non viene trovata alcuna feature valida → il popup viene chiuso (`setClickInfo(null)`).

---

## 4. `vectorLayerLibre.js` (componente `VectorLayerLibre`)

Refactoring più esteso, ma filosofia invariata: **stessa API esterna**, maggiore robustezza + supporto icone custom.

### 4a. Introdotta `getMapObj()`

```js
const getMapObj = useCallback(() => {
  try {
    return mapRef?.getMap?.() || null;
  } catch {
    return null;
  }
}, [mapRef]);
```

Questa funzione viene usata per ottenere in modo sicuro l’istanza `MaplibreMap` ed è utilizzata per:

- aggiornamento dello stile (`updateLayerStyle`),
- fit ai bounds (`fitLayerToBounds`),
- applicazione dei filtri,
- gestione delle icone custom.

### 4b. Nuova prop `images` e gestione icone custom

Aggiunta prop opzionale per la gestione di icone/immagini (non sprite globali):

```js
images: {
  [iconName]: string | { src, sdf?, pixelRatio?, ...opzioni extra }
}
```

Con le seguenti ottimizzazioni interne:

- `IMG_CACHE` per non rielaborare la stessa icona (stessa URL + stessi parametri).  
- `IMG_INFLIGHT` per evitare richieste duplicate mentre un’icona è già in fase di caricamento/elaborazione.  
- Rimozione opzionale dello sfondo bianco con una tolleranza configurabile.  
- Disegno opzionale di un “ring” circolare intorno all’icona.  
- Creazione di un `ImageBitmap` finale e registrazione nella mappa tramite:

  ```js
  map.addImage(name, processed.bitmap, {
    sdf: !!opts.sdf,
    pixelRatio: processed.ratio,
  });
  ```

### 4c. Fit ai bounds del layer

Rimane il comportamento legato a `fitToContent = true` → calcolo del bbox con `geojson-bbox` e `fitBounds` sulla mappa.

Le differenze:

- Ora viene usato `getMapObj()` per ottenere la mappa in modo sicuro.  
- Viene aggiunto un padding esplicito per evitare che la geometria sia schiacciata sui bordi della viewport.

### 4d. Lifecycle / effetti

La gestione dei `useEffect` è stata resa più chiara e robusta, distinguendo due responsabilità principali:

1. **Effetto per stile/bounds**  
   - Chiama `updateLayerStyle()` (layout, paint, metadata, filtri, icone).  
   - Chiama `fitLayerToBounds()`.  
   - Registra un listener su `styledata` e ne gestisce il cleanup al momento dell’unmount.

2. **Effetto per il fetch dei dati**  
   - Carica il GeoJSON tramite `getDataFromSource(source)`.  
   - Salva i dati nello stato (`geojsonData`).  
   - Chiama subito `addCustomImages()` per avere le icone già disponibili.  
   - Se è presente un `filter`, prova ad applicarlo immediatamente usando `getMapObj()` e `plain2maplibre`.

---

## 5. `gatsby-node.js` (routing multi–progetto)

Il file `gatsby-node.js` è stato aggiornato per supportare in modo esplicito una struttura di sito con più “sotto–progetti” (es. `SARAS` e `SA`), mantenendo al tempo stesso la retro–compatibilità con il comportamento precedente.

In sintesi:

- Mantiene la logica speciale per cui la pagina con `slug: "home"` viene mappata su `/` (landing globale).  
- Supporta in modo esplicito **slug annidati** nel frontmatter (es. `"saras/home"`, `"sa/home_sa"`, `"saras/atlante"`, `"sa/atlante"`), che vengono trasformati in path come `/saras/home`, `/sa/atlante`, ecc. senza bisogno di logica aggiuntiva lato routing.  
- La query GraphQL resta centrata su `allMdx` e continua a leggere `id`, `frontmatter.slug`, `frontmatter.title`, `frontmatter.description` e `internal.contentFilePath`.  
- Il campo opzionale `frontmatter.project` è pensato per i componenti (navbar, header, ecc.) e **non è usato** per decidere la creazione delle pagine: se manca, il comportamento è identico a prima.

Effetti pratici:

- Un sito “vecchio stile” che non usa `project` continua a funzionare come prima (tutti gli MDX con `slug` valido generano pagine, e la home è quella con `slug: "home"`).  
- È possibile organizzare nuovi contenuti per progetto semplicemente impostando slug annidati (es. `saras/...`, `sa/...`) senza cambiare nient’altro.

---

## 6. `autoNavbar.js` (menu per progetto: SARAS / SA)

Il componente `AutoNavbar` è stato esteso per essere consapevole del “progetto” corrente (es. se siamo nella sezione `SARAS` o `SA`), filtrando dinamicamente le voci di menu, ma senza rompere i siti esistenti.

### 6a. Query GraphQL arricchita

La `useStaticQuery` ora chiede, oltre a `slug`, `title` e `menu_position`, anche il campo opzionale:

```graphql
frontmatter {
  slug
  title
  menu_position
  project
}
```

Il filtro `menu_position > 0` e l’ordinamento ascendente per `menu_position` rimangono invariati.

### 6b. Rilevamento del progetto dalla URL

All’interno di `AutoNavbar` viene usato il path corrente (es. `/saras/home`, `/sa/atlante`, `/`) per capire in quale sezione ci troviamo, ad esempio con una funzione del tipo:

```js
const detectProjectFromPath = (path) => {
  if (path.startsWith("/sa/") || path === "/sa" || path === "/sa/") return "SA";
  if (path.startsWith("/saras/") || path === "/saras" || path === "/saras/") return "SARAS";
  return null; // landing / pagine globali
};
```

Il risultato (`currentProject`) viene poi utilizzato per filtrare le voci di menu.

### 6c. Filtraggio delle voci di menu

Per ciascun nodo `allMdx.nodes`:

- se manca `slug` o è `"home"`, il nodo non viene mostrato nel menu;
- si legge `frontmatter.project` (se assente → `null`);
- se `currentProject` è `null` (landing globale), vengono mostrati **solo** gli MDX senza `project` → comportamento identico alla vecchia navbar su un sito mono–progetto;
- se `currentProject` è ad es. `"SARAS"`, vengono mostrati solo gli MDX con `project: "SARAS"`;
- analogamente per `"SA"`.

L’output finale rimane una lista di `<Nav.Link>` che puntano a `withPrefix("/" + frontmatter.slug)`.

### 6d. Retro–compatibilità

- In un sito che non usa il campo `project`, tutti gli MDX hanno `project = null`: in questo caso, `currentProject` è sempre `null` e la navbar si comporta esattamente come prima (mostra tutte le pagine con `menu_position > 0`).  
- In un sito multi–progetto, è sufficiente impostare `project: "SARAS"` o `project: "SA"` nei frontmatter delle pagine e usare slug annidati (`saras/...`, `sa/...`) per ottenere automaticamente due menu separati, senza toccare la logica di routing.

---

## Prossime patch

- aggiornare testi/immagini SA  
- aggiungere logo SA  
- personalizzazione header/navbar in base alla sezione  
- aggiunta della sezione "pubblicazioni" per SA  
- aggiungere LLM txt e metadati per indicizzazione sito (AI, google)  
- migliorare gestione immmagini con sprite?