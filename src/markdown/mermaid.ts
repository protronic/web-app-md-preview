/**
 * ```mermaid code blocks as diagrams, like GitHub. Loaded only when a
 * document has one (mermaid is the largest part of the app). `strict` keeps
 * diagrams from running scripts or adding click handlers and sanitizes
 * labels; the SVG mermaid returns is inserted as it is.
 */
import mermaid from 'mermaid';

let counter = 0;

export async function renderDiagrams(
  blocks: HTMLElement[],
  dark: boolean,
  isCurrent: () => boolean,
): Promise<void> {
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: dark ? 'dark' : 'default',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", "Noto Sans", Helvetica, Arial, sans-serif',
  });
  // One after the other: mermaid renders through a shared off-screen element.
  for (const block of blocks) {
    const source = block.querySelector('.md-mermaid-source')?.textContent ?? '';
    try {
      const {svg} = await mermaid.render(`md-preview-mermaid-${++counter}`, source);
      if (!isCurrent()) return;
      block.innerHTML = svg;
      block.dataset.mdRendered = 'true';
    } catch (error) {
      if (!isCurrent()) return;
      block.classList.add('md-mermaid-error');
      const message = document.createElement('p');
      message.className = 'md-mermaid-message';
      message.textContent = `Diagramm konnte nicht dargestellt werden: ${error instanceof Error ? error.message : String(error)}`;
      block.prepend(message);
    }
  }
}
