import * as React from "react"
import { navigate, withPrefix, graphql, useStaticQuery } from "gatsby"

const STORAGE_KEY = "current_project_atlanti"
const normalize = (p = "") => p.replace(/\/+$/, "")

let slugProjectMap = null // <-- cache globale

function inferProjectFromPath(pathname = "") {
  // match a segmenti, non substring
  if (/(^|\/)saras(\/|$)/i.test(pathname)) return "saras"
  if (/(^|\/)sa(\/|$)/i.test(pathname)) return "sa"
  return null
}

function safeGet() {
  try {
    return window.localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

function safeSet(v) {
  try {
    window.localStorage.setItem(STORAGE_KEY, v)
  } catch {}
}

function isLandingPath(pathname = "") {
  const root = normalize(withPrefix("/"))
  return normalize(pathname) === root
}

function setNavbarVisible(visible) {
  if (typeof document === "undefined") return
  const navbars = document.querySelectorAll(".navbar")
  navbars.forEach((nav) => {
    if (!nav.dataset.origDisplay) nav.dataset.origDisplay = nav.style.display || ""
    nav.style.display = visible ? nav.dataset.origDisplay : "none"
  })
}

function getSlugFromHref(href = "") {
  if (typeof window === "undefined") return null
  try {
    const url = new URL(href, window.location.origin)
    let path = url.pathname || "/"

    // rimuovi pathPrefix (se c’è)
    const prefRoot = normalize(withPrefix("/")) // es. "/repo" oppure ""
    if (prefRoot && path.startsWith(prefRoot)) {
      path = path.slice(prefRoot.length)
      if (!path.startsWith("/")) path = "/" + path
    }

    // slug = path senza slash iniziale/finale
    return path.replace(/^\/+|\/+$/g, "")
  } catch {
    return null
  }
}

function linkProjectByHref(href = "") {
  // 1) fast path: se href contiene segmenti /saras/ o /sa/
  const bySegment = inferProjectFromPath(href)
  if (bySegment) return bySegment

  // 2) fallback: slug -> project da GraphQL (risolve "/crediti")
  const slug = getSlugFromHref(href)
  if (!slug || !slugProjectMap) return null

  return slugProjectMap.get(slug) || null
}

function applyFilterToNavbar(project) {
  if (typeof document === "undefined") return
  if (!project) return

  const links = document.querySelectorAll(".navbar a.nav-link")
  links.forEach((a) => {
    const href = a.getAttribute("href") || ""
    const p = linkProjectByHref(href)

    // se non riusciamo a determinare il progetto (link esterno / pagina non mappata), lasciamo visibile
    if (!p) return

    const wrapper = a.closest(".containerLink") || a
    if (!wrapper.dataset.origDisplay) wrapper.dataset.origDisplay = wrapper.style.display || ""

    wrapper.style.display = p === project ? wrapper.dataset.origDisplay : "none"
  })
}

function applyAll() {
  if (typeof window === "undefined") return

  const pathname = window.location.pathname || "/"
  const landing = isLandingPath(pathname)

  if (landing) {
    setNavbarVisible(false)
    return
  }

  setNavbarVisible(true)

  const fromPath = inferProjectFromPath(pathname)
  if (fromPath) safeSet(fromPath)
  const project = fromPath || safeGet()

  applyFilterToNavbar(project)
}

function shouldInterceptAnchor(a) {
  const href = a?.getAttribute?.("href") || ""
  if (!href) return false
  if (href.startsWith("http://") || href.startsWith("https://")) return false
  if (href.startsWith("mailto:") || href.startsWith("tel:")) return false
  if (a.getAttribute("target") && a.getAttribute("target") !== "_self") return false
  if (a.hasAttribute("download")) return false
  return true
}

function installOnce() {
  if (typeof window === "undefined") return
  if (window.__PROJECT_NAVSYNC_INSTALLED__) return
  window.__PROJECT_NAVSYNC_INSTALLED__ = true

  setTimeout(applyAll, 0)

  document.addEventListener(
    "click",
    (e) => {
      if (e.defaultPrevented) return
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return

      const a = e.target?.closest?.("a")
      if (!a) return
      if (!shouldInterceptAnchor(a)) return

      const href = a.getAttribute("href") || ""

      // se il link è di progetto, aggiorna lo storage
      const p = linkProjectByHref(href)
      if (p) safeSet(p)

      e.preventDefault()
      navigate(href).then(() => setTimeout(applyAll, 0))
    },
    true
  )

  const mo = new MutationObserver(() => applyAll())
  mo.observe(document.body, { childList: true, subtree: true })
}

// API per i bottoni della landing
export function setCurrentProject(project) {
  if (typeof window === "undefined") return
  const p = (project || "").toLowerCase()
  if (p !== "saras" && p !== "sa") return
  safeSet(p)
  applyAll()
}

export default function ProjectNavSync() {
  // <-- qui costruisci la mappa slug -> project senza toccare la navbar
  const data = useStaticQuery(graphql`
    {
      allMdx {
        nodes {
          frontmatter {
            slug
            project
          }
        }
      }
    }
  `)

  React.useEffect(() => {
    if (!slugProjectMap) {
      slugProjectMap = new Map()
      for (const n of data.allMdx.nodes || []) {
        const slug = n?.frontmatter?.slug
        const proj = n?.frontmatter?.project
        if (!slug || !proj) continue
        const key = slug.replace(/^\/+|\/+$/g, "")
        const val = String(proj).toLowerCase()
        if (val === "saras" || val === "sa") slugProjectMap.set(key, val)
      }
    }

    installOnce()
  }, [data])

  return null
}
