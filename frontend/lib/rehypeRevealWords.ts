import type { Element, ElementContent, Root } from 'hast'

const WORD_MS = 45
const LONGEST_MS = 2500

/** How long a reply takes to appear, so that what follows it can wait. */
export const revealTime = (text: string) => Math.min(text.split(/\s+/).length * WORD_MS, LONGEST_MS)

const classesOf = (element: Element) => {
  const names = element.properties?.className
  return Array.isArray(names) ? names : []
}

/** Fades a reply in word by word. A formula counts as one word. Code and headings appear at once. */
export function rehypeRevealWords() {
  return (tree: Root) => {
    const revealed: Element[] = []

    const visit = (parent: Root | Element) => {
      parent.children = parent.children.flatMap((child): ElementContent[] => {
        if (child.type === 'text') {
          return child.value
            .split(/(\s+)/)
            .filter(Boolean)
            .map((part): ElementContent => {
              if (!part.trim()) return { type: 'text', value: part }
              const word: Element = {
                type: 'element',
                tagName: 'span',
                properties: { className: ['chat-word'] },
                children: [{ type: 'text', value: part }],
              }
              revealed.push(word)
              return word
            })
        }
        if (child.type === 'element') {
          const classes = classesOf(child)
          if (classes.includes('katex') || classes.includes('katex-display')) {
            child.properties.className = [...classes, 'chat-word']
            revealed.push(child)
          } else if (!/^(pre|code|h[1-6])$/.test(child.tagName)) {
            visit(child)
          }
        }
        return [child as ElementContent]
      })
    }
    visit(tree)

    const gap = Math.min(WORD_MS, LONGEST_MS / Math.max(revealed.length, 1))
    revealed.forEach((element, index) => {
      element.properties.style = `animation-delay:${Math.round(index * gap)}ms`
    })
  }
}
