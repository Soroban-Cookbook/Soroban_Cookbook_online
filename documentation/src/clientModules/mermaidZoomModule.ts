/**
 * Mermaid Diagram Zoom/Pan Client Module — Issue #316
 *
 * `@docusaurus/theme-mermaid` renders each ```mermaid``` code block as an
 * inline SVG on the client (asynchronously, after the page mounts). This
 * module watches for those SVGs and makes them interactive: clicking (or
 * pressing Enter/Space) opens the diagram in a full-screen lightbox that
 * supports scroll-to-zoom and drag-to-pan.
 *
 * Detecting rendered diagrams
 * ────────────────────────────
 * Mermaid.js assigns the rendered SVG root an `id` starting with "mermaid"
 * (the id docusaurus-theme-mermaid passes to `mermaid.render()`), and the
 * theme's wrapper `<div>` carries a CSS-module class containing the literal
 * substring "mermaid" regardless of its hashed suffix. Both are used as
 * fallback selectors, similar to the selector-list pattern in
 * `searchAnalyticsModule.ts`.
 */

const DIAGRAM_SELECTORS = ['svg[id^="mermaid"]', '[class*="mermaid" i] svg'];
const ENHANCED_ATTR = 'data-zoom-enhanced';
const MIN_SCALE = 0.5;
const MAX_SCALE = 4;
const SCALE_STEP = 0.2;

// ─── Lightbox ───────────────────────────────────────────────────────────────

/**
 * Transform and drag state for the lightbox. It lives on the single
 * `Lightbox` instance instead of in module-level variables, and is fully
 * reset whenever a diagram is opened or the lightbox is closed, so one
 * diagram's zoom/pan (or an unfinished drag) never leaks into the next
 * (issue #1481).
 */
interface ZoomState {
  scale: number;
  translateX: number;
  translateY: number;
  isDragging: boolean;
  dragStartX: number;
  dragStartY: number;
}

function initialZoomState(): ZoomState {
  return {
    scale: 1,
    translateX: 0,
    translateY: 0,
    isDragging: false,
    dragStartX: 0,
    dragStartY: 0,
  };
}

function createButton(label: string, text: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'mermaid-zoom-button';
  button.setAttribute('aria-label', label);
  button.textContent = text;
  button.addEventListener('click', onClick);
  return button;
}

class Lightbox {
  private readonly overlay: HTMLDivElement;
  private readonly viewport: HTMLDivElement;
  private state: ZoomState = initialZoomState();

  constructor() {
    this.overlay = document.createElement('div');
    this.overlay.className = 'mermaid-zoom-overlay';

    const dialog = document.createElement('div');
    dialog.className = 'mermaid-zoom-dialog';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-label', 'Diagram zoom view');

    const toolbar = document.createElement('div');
    toolbar.className = 'mermaid-zoom-toolbar';
    toolbar.append(
      createButton('Zoom out', '−', () => this.zoomBy(-SCALE_STEP)),
      createButton('Reset zoom', 'Reset', () => this.resetTransform()),
      createButton('Zoom in', '+', () => this.zoomBy(SCALE_STEP)),
    );

    const closeButton = createButton('Close diagram zoom view', '×', () => this.close());
    closeButton.classList.add('mermaid-zoom-close');
    toolbar.append(closeButton);

    this.viewport = document.createElement('div');
    this.viewport.className = 'mermaid-zoom-viewport';

    dialog.append(toolbar, this.viewport);
    this.overlay.append(dialog);
    document.body.append(this.overlay);

    this.overlay.addEventListener('click', (event) => {
      if (event.target === this.overlay) this.close();
    });

    this.viewport.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        this.zoomBy(event.deltaY < 0 ? SCALE_STEP : -SCALE_STEP);
      },
      { passive: false },
    );

    this.viewport.addEventListener('mousedown', (event) => {
      this.state.isDragging = true;
      this.state.dragStartX = event.clientX - this.state.translateX;
      this.state.dragStartY = event.clientY - this.state.translateY;
    });

    window.addEventListener('mousemove', (event) => {
      if (!this.isOpen() || !this.state.isDragging) return;
      this.state.translateX = event.clientX - this.state.dragStartX;
      this.state.translateY = event.clientY - this.state.dragStartY;
      this.applyTransform();
    });

    window.addEventListener('mouseup', () => {
      this.state.isDragging = false;
    });

    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') this.close();
    });
  }

  isConnected(): boolean {
    return this.overlay.isConnected;
  }

  isOpen(): boolean {
    return this.overlay.classList.contains('mermaid-zoom-open');
  }

  /** Shows `svg`, replacing any diagram already open, with a fresh transform. */
  open(svg: SVGSVGElement): void {
    this.viewport.replaceChildren(svg.cloneNode(true));
    this.resetTransform();
    this.overlay.classList.add('mermaid-zoom-open');
  }

  close(): void {
    this.overlay.classList.remove('mermaid-zoom-open');
    this.viewport.replaceChildren();
    this.resetTransform();
  }

  private applyTransform(): void {
    const { translateX, translateY, scale } = this.state;
    this.viewport.style.transform = `translate(${translateX}px, ${translateY}px) scale(${scale})`;
  }

  private resetTransform(): void {
    this.state = initialZoomState();
    this.applyTransform();
  }

  private zoomBy(delta: number): void {
    this.state.scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, this.state.scale + delta));
    this.applyTransform();
  }
}

let lightbox: Lightbox | null = null;

function openLightbox(svg: SVGSVGElement): void {
  // Only one lightbox ever exists; recreate it if the page removed it.
  if (!lightbox || !lightbox.isConnected()) lightbox = new Lightbox();
  lightbox.open(svg);
}

// ─── Diagram discovery ──────────────────────────────────────────────────────

function hasPotentialMermaidContent(): boolean {
  return document.querySelector('svg[id^="mermaid"], [class*="mermaid" i]') !== null;
}

function findDiagrams(): SVGSVGElement[] {
  const found = new Set<SVGSVGElement>();
  DIAGRAM_SELECTORS.forEach((selector) => {
    document.querySelectorAll<SVGSVGElement>(selector).forEach((svg) => found.add(svg));
  });
  return Array.from(found);
}

function enhanceDiagram(svg: SVGSVGElement): void {
  if (svg.hasAttribute(ENHANCED_ATTR)) return;
  svg.setAttribute(ENHANCED_ATTR, 'true');
  svg.classList.add('mermaid-zoom-target');
  svg.setAttribute('role', 'button');
  svg.setAttribute('tabindex', '0');
  svg.setAttribute('aria-label', 'Open diagram in zoomable view');

  const activate = () => openLightbox(svg);
  svg.addEventListener('click', activate);
  svg.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      activate();
    }
  });
}

function enhanceAllDiagrams(): void {
  if (!hasPotentialMermaidContent()) return;
  findDiagrams().forEach(enhanceDiagram);
}

// ─── Module lifecycle ───────────────────────────────────────────────────────

let mutationObserver: MutationObserver | null = null;

function observeForDiagrams(): void {
  enhanceAllDiagrams();

  mutationObserver?.disconnect();
  mutationObserver = new MutationObserver(() => enhanceAllDiagrams());
  mutationObserver.observe(document.body, { childList: true, subtree: true });
}

/** Called on every client-side navigation in case new diagrams mount. */
export function onRouteDidUpdate(): void {
  observeForDiagrams();
}

// Bootstrap on module load for the initial page
if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', observeForDiagrams);
  } else {
    observeForDiagrams();
  }
}
