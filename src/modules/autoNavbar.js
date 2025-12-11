import * as React from "react"
import { Container, Nav, Navbar } from "react-bootstrap"
import styled from "styled-components"
import { useStaticQuery, graphql, withPrefix } from "gatsby"
import { useLocation } from "@reach/router" // NEW: ci serve per sapere l'URL corrente

// NEW: utility per normalizzare i path togliendo "/" iniziale/finale
const normalizePath = (path) => path.replace(/^\/|\/$/g, "")

function AutoNavbar({ currentLang, siteTitle }) {
  // IMPORTANTE: dentro il template literal GraphQL NON mettiamo commenti JS
  const data = useStaticQuery(graphql`
    {
      allMdx(sort: { frontmatter: { menu_position: ASC } }) {
        nodes {
          id
          frontmatter {
            slug
            title
            menu_position
            project
          }
        }
      }
    }
  `)

  const location = useLocation()
  const allNodes = data.allMdx.nodes || []

  // NEW: se almeno una pagina usa "project", sappiamo che siamo in modalità multi-progetto
  const hasProjects = allNodes.some(
    (node) => !!(node.frontmatter && node.frontmatter.project)
  )

  // NEW: rimuoviamo l'eventuale pathPrefix (es. GitHub Pages) dal pathname
  const rawPath = location?.pathname || "/"
  const prefixedRoot = withPrefix(`/`)
  let pathWithoutPrefix = rawPath

  if (rawPath.startsWith(prefixedRoot)) {
    // taglia tutto il prefisso, ma lascia una "/" iniziale
    pathWithoutPrefix = rawPath.slice(prefixedRoot.length - 1)
  }

  const currentPath = normalizePath(pathWithoutPrefix)

  // NEW: individuiamo il nodo MDX corrispondente alla pagina corrente
  const currentNode =
    allNodes.find(
      (node) => normalizePath(`/${node.frontmatter.slug}`) === currentPath
    ) ||
    allNodes.find(
      (node) => normalizePath(node.frontmatter.slug || "") === currentPath
    )

  // NEW: progetto corrente (SARAS / SA) se presente
  const currentProject = currentNode?.frontmatter?.project || null

  // NEW: pagina "landing" SOLO se:
  // - esistono progetti (hasProjects === true)
  // - siamo sulla home (slug "home") senza project
  //
  // In questo caso NON mostriamo la navbar.
  const isLanding =
    hasProjects &&
    (
      !currentPath ||
      (currentNode &&
        currentNode.frontmatter.slug === "home" &&
        !currentProject)
    )

  if (isLanding) {
    return null
  }

  // NEW: costruiamo l'elenco delle voci di menu applicando:
  // - menu_position > 0
  // - eventuale filtro di lingua (logica pre-esistente)
  // - eventuale filtro di progetto (solo se currentProject è valorizzato)
  const menuItems = allNodes.filter((node) => {
    const fm = node.frontmatter || {}
    const hasMenuPosition =
      typeof fm.menu_position === "number" && fm.menu_position > 0

    if (!hasMenuPosition) return false

    // logica lingua: invariata rispetto alla versione originale
    const matchesLang =
      (currentLang && fm.slug && fm.slug.includes(`${currentLang}/`)) ||
      !currentLang

    // filtro per progetto:
    // - se currentProject è definito, mostriamo solo le pagine dello stesso progetto
    // - se currentProject è null (sito senza "project"), non filtriamo
    const matchesProject = currentProject
      ? fm.project === currentProject
      : true

    return matchesLang && matchesProject
  })

  return (
    <Menu>
      <Navbar expand="lg" className="bg-body-tertiary">
        <Container>
          {/* Brand che punta sempre alla root (landing) */}
          <Navbar.Brand href={withPrefix(`/`)}>
            {siteTitle}
          </Navbar.Brand>
          <Navbar.Toggle aria-controls="basic-navbar-nav" />
          <Navbar.Collapse id="basic-navbar-nav">
            <Nav className="me-auto">
              {menuItems.map((menuItem) => (
                <div className="containerLink" key={menuItem.id}>
                  <Nav.Link
                    href={withPrefix(`/${menuItem.frontmatter.slug}`)}
                    className="nav-item my-2"
                  >
                    {menuItem.frontmatter.title}
                  </Nav.Link>
                </div>
              ))}
            </Nav>
          </Navbar.Collapse>
        </Container>
      </Navbar>
    </Menu>
  )
}

// style
const Menu = styled.div`
  .bg-body-tertiary {
    background-color: #ececec !important;
  }
`

export default AutoNavbar
