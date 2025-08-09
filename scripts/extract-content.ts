import { promises as fs } from 'fs'
import path from 'path'
import { parse, Node } from 'node-html-parser'

const __dirname = path.dirname(new URL(import.meta.url).pathname)

/**
 * Scans every component `index.html` within `lib/themes`, extracts all text
 * nodes and replaces them with unique identifiers wrapped in double curly
 * braces. For each component a `content.json` file is generated containing
 * the mapping between the identifier and the original text content.
 */
async function extractContent(): Promise<void> {
  const themesDir = path.resolve(__dirname, '../lib/themes')
  const themes = await fs.readdir(themesDir)

  for (const theme of themes) {
    const themePath = path.join(themesDir, theme)
    const themeStat = await fs.stat(themePath)
    if (!themeStat.isDirectory()) continue

    const components = await fs.readdir(themePath)
    for (const component of components) {
      const componentPath = path.join(themePath, component)
      const htmlPath = path.join(componentPath, 'index.html')

      try {
        const html = await fs.readFile(htmlPath, 'utf8')
        const root = parse(html)
        const content: Record<string, string> = {}
        let counter = 1

        const walk = (node: Node): void => {
          // Text node
          if (node.nodeType === 3) {
            const text = (node.rawText || '').trim()
            if (text) {
              const key = `${theme}-${component}-${counter++}`
              content[key] = text
              // Replace the text in the HTML with the identifier
              node.rawText = `{{${key}}}`
            }
            return
          }

          // Skip walking into script or style tags
          const tag = (node as any).rawTagName
          if (tag && ['script', 'style'].includes(tag.toLowerCase())) return

          const children = (node as any).childNodes as Node[] | undefined
          if (children) {
            children.forEach((child) => walk(child))
          }
        }

        walk(root)

        // Write updated HTML and content.json
        await fs.writeFile(htmlPath, root.toString())
        await fs.writeFile(path.join(componentPath, 'content.json'), JSON.stringify(content, null, 2))
      } catch (error) {
        // Ignore components without an index.html file
      }
    }
  }
}

extractContent().catch((err) => {
  console.error(err)
  process.exit(1)
})
