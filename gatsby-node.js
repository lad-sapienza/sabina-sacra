const path = require("path")
const postTemplate = path.resolve(`./src/templates/contents.jsx`)

// NEW: definiamo esplicitamente il tipo del frontmatter per MDX.
// Questo rende disponibili i campi (incluso "project") nello schema GraphQL
// anche se non sono presenti in TUTTI i file MDX.
exports.createSchemaCustomization = ({ actions }) => {
  const { createTypes } = actions
  createTypes(`
    type MdxFrontmatter {
      slug: String
      title: String
      description: String
      date: Date @dateformat
      menu_position: Int
      project: String   # NEW: campo opzionale per distinguere progetti (es. "SARAS" / "SA")
    }
  `)
}

// Creazione delle pagine a partire dagli MDX
// (logica IDENTICA a quella che avevi, salvo l'aggiunta di createSchemaCustomization sopra)
exports.createPages = async ({ graphql, actions, reporter }) => {
  const { createPage } = actions

  const result = await graphql(`
    query {
      allMdx {
        nodes {
          id
          frontmatter {
            description
            slug
            title
          }
          internal {
            contentFilePath
          }
        }
      }
    }
  `)

  if (result.errors) {
    reporter.panicOnBuild("Error loading MDX result", result.errors)
  }

  // Create pages per ogni MDX (come prima)
  const posts = result.data.allMdx.nodes

  posts.forEach(node => {
    // Se lo slug è "home" mappiamo a "/"; altrimenti usiamo lo slug così com'è.
    const pagePath =
      node.frontmatter.slug === "home" ? "/" : node.frontmatter.slug

    createPage({
      path: pagePath,
      component: `${postTemplate}?__contentFilePath=${node.internal.contentFilePath}`,
      context: { id: node.id },
    })
  })
}
