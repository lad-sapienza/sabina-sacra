import * as React from "react"
import { graphql, useStaticQuery, withPrefix } from "gatsby"
import { useLocation } from "@reach/router"
import sabinaLogo from "../images/logo-sabina-sacra.png"
import valleAnieneLogo from "../images/logo-valle-aniene.png"

const STORAGE_KEY = "current_project_atlanti"
const normalize = (p = "") => String(p || "").replace(/^\/+|\/+$/g, "")

let headerOriginalHtml = null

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

function inferProjectFromPath(pathname = "") {
  if (/(^|\/)saras(\/|$)/i.test(pathname)) return "saras"
  if (/(^|\/)sa(\/|$)/i.test(pathname)) return "sa"
  return null
}

function stripPathPrefix(pathname = "") {
  const raw = pathname || "/"
  const prefixedRoot = withPrefix(`/`)
  let out = raw

  if (prefixedRoot && prefixedRoot !== "/" && raw.startsWith(prefixedRoot)) {
    out = raw.slice(prefixedRoot.length - 1)
  }

  return out || "/"
}

function pathnameToSlug(pathname = "") {
  return normalize(stripPathPrefix(pathname))
}

function buildMaps(nodes = []) {
  const pageMetaMap = new Map()
  const slugProjectMap = new Map()

  for (const n of nodes) {
    const slug = n?.frontmatter?.slug
    const project = n?.frontmatter?.project
      ? String(n.frontmatter.project).toLowerCase()
      : null

    if (!slug) continue

    const key = normalize(slug)

    pageMetaMap.set(key, {
      slug: key,
      project,
    })

    if (project === "sa" || project === "saras") {
      slugProjectMap.set(key, project)
    }
  }

  return { pageMetaMap, slugProjectMap }
}

function getCurrentPageMeta(pageMetaMap, pathname = "") {
  const slug = pathnameToSlug(pathname)

  if (pageMetaMap.has(slug)) return pageMetaMap.get(slug)

  if (!slug && pageMetaMap.has("home")) return pageMetaMap.get("home")

  return null
}

function isLandingPage(meta, pathname = "") {
  if (meta?.slug === "home" && !meta?.project) return true

  const root = normalize(withPrefix("/"))
  return normalize(pathname) === root
}

function setNavbarVisible(visible) {
  if (typeof document === "undefined") return

  const navbars = document.querySelectorAll(".navbar")
  navbars.forEach((nav) => {
    if (!nav.dataset.origDisplay) {
      nav.dataset.origDisplay = nav.style.display || ""
    }
    nav.style.display = visible ? nav.dataset.origDisplay : "none"
  })
}

function getSlugFromHref(href = "") {
  if (typeof window === "undefined") return null

  try {
    const url = new URL(href, window.location.origin)
    let path = url.pathname || "/"

    const prefRoot = withPrefix("/")
    if (prefRoot && prefRoot !== "/" && path.startsWith(prefRoot)) {
      path = path.slice(prefRoot.length)
      if (!path.startsWith("/")) path = "/" + path
    }

    return normalize(path)
  } catch {
    return null
  }
}

function linkProjectByHref(href = "", slugProjectMap) {
  const bySegment = inferProjectFromPath(href)
  if (bySegment) return bySegment

  const slug = getSlugFromHref(href)
  if (!slug) return null

  return slugProjectMap.get(slug) || null
}

function filterNavbar(project, slugProjectMap) {
  if (typeof document === "undefined") return

  const links = document.querySelectorAll(".navbar a.nav-link")

  links.forEach((a) => {
    const wrapper = a.closest(".containerLink") || a

    if (!wrapper.dataset.origDisplay) {
      wrapper.dataset.origDisplay = wrapper.style.display || ""
    }

    wrapper.style.display = wrapper.dataset.origDisplay
  })

  if (!project) return

  links.forEach((a) => {
    const href = a.getAttribute("href") || ""
    const p = linkProjectByHref(href, slugProjectMap)

    if (!p) return

    const wrapper = a.closest(".containerLink") || a
    wrapper.style.display = p === project ? wrapper.dataset.origDisplay : "none"
  })
}

function cacheOriginalHeader() {
  if (typeof document === "undefined") return

  const header = document.querySelector("header.bg-primary")
  if (!header) return

  if (!headerOriginalHtml) {
    headerOriginalHtml = header.innerHTML
  }
}

function applyHeaderBranding(mode) {
  if (typeof document === "undefined") return

  cacheOriginalHeader()

  const header = document.querySelector("header.bg-primary")
  if (!header || !headerOriginalHtml) return

  if (header.dataset.brandMode === mode) return

  const homeHref = withPrefix("/")
  const oldLogo = sabinaLogo
  const newLogo = valleAnieneLogo

  if (mode === "saras") {
    header.innerHTML = headerOriginalHtml
    header.dataset.brandMode = "saras"
    return
  }

  if (mode === "landing") {
    header.innerHTML = `
      <div class="container">
        <div class="d-sm-flex align-items-center text-center">
          <div class="d-flex align-items-center justify-content-center flex-wrap">
            <a href="${homeHref}">
              <img
                src="${oldLogo}"
                alt="Sabina Sacra"
                class="img-fluid"
                style="width: 150px; max-width: 100%;"
              />
            </a>
            <a href="${homeHref}" class="ms-3">
              <img
                src="${newLogo}"
                alt="Logo Valle dell'Aniene"
                class="img-fluid"
                style="width: 150px; max-width: 100%;"
              />
            </a>
          </div>
          <div class="text-start ms-3">
            <h1 class="mb-0">Archeologia del Sacro · WP5</h1>
          </div>
        </div>
      </div>
    `
    header.dataset.brandMode = "landing"
    return
  }

  if (mode === "sa") {
    header.innerHTML = `
      <div class="container">
        <div class="d-sm-flex align-items-center text-center">
          <a href="${homeHref}">
            <img
              src="${newLogo}"
              alt="Logo Valle dell'Aniene"
              class="img-fluid"
              style="width: 150px; max-width: 100%;"
            />
          </a>
          <div class="text-start ms-3">
            <h1>Il paesaggio sacrale lungo l'Aniene e la via Tiburtina Valeria</h1>
            <p class="lead mb-0">Dall'alta Sabina all'Appennino: contesti archeologici e testi antichi</p>
          </div>
        </div>
      </div>
    `
    header.dataset.brandMode = "sa"
  }
}

export function setCurrentProject(project) {
  if (typeof window === "undefined") return
  const p = String(project || "").toLowerCase()
  if (p !== "sa" && p !== "saras") return
  safeSet(p)
}

export default function ProjectNavSync() {
  const location = useLocation()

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
    if (typeof window === "undefined") return

    const { pageMetaMap, slugProjectMap } = buildMaps(data.allMdx.nodes || [])
    const pathname = location?.pathname || "/"
    const meta = getCurrentPageMeta(pageMetaMap, pathname)
    const landing = isLandingPage(meta, pathname)

    const explicitProject = meta?.project || inferProjectFromPath(pathname)

    if (explicitProject) {
      safeSet(explicitProject)
    }

    const activeProject = explicitProject || safeGet()

    const run = () => {
      if (landing) {
        setNavbarVisible(false)
        applyHeaderBranding("landing")
        return
      }

      setNavbarVisible(true)
      filterNavbar(activeProject, slugProjectMap)

      if (activeProject === "sa") {
        applyHeaderBranding("sa")
      } else {
        applyHeaderBranding("saras")
      }
    }

    const raf = window.requestAnimationFrame(run)
    return () => window.cancelAnimationFrame(raf)
  }, [location?.pathname, data])

  return null
}