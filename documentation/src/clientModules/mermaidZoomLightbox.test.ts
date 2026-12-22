/**
 * Lightbox state tests for mermaidZoomModule.ts — issue #1481.
 *
 * Zoom/pan/drag state must belong to the lightbox and be reset on every open
 * and close, so opening a second diagram never inherits the first one's
 * transform or an unfinished drag.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { onRouteDidUpdate } from './mermaidZoomModule';

const diagrams: SVGSVGElement[] = [];

function addDiagram(id: string): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.id = id;
  document.body.append(svg);
  diagrams.push(svg);
  return svg;
}

const overlay = () => document.querySelector<HTMLDivElement>('.mermaid-zoom-overlay')!;
const viewport = () => document.querySelector<HTMLDivElement>('.mermaid-zoom-viewport')!;
const isOpen = () => overlay().classList.contains('mermaid-zoom-open');
const RESET = 'translate(0px, 0px) scale(1)';

function zoomIn(times = 1): void {
  for (let i = 0; i < times; i++) {
    viewport().dispatchEvent(new WheelEvent('wheel', { deltaY: -1, cancelable: true }));
  }
}

function drag(fromX: number, toX: number): void {
  viewport().dispatchEvent(new MouseEvent('mousedown', { clientX: fromX, clientY: 0 }));
  window.dispatchEvent(new MouseEvent('mousemove', { clientX: toX, clientY: 0 }));
}

const pressEscape = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));

describe('mermaid zoom lightbox state (#1481)', () => {
  let first: SVGSVGElement;
  let second: SVGSVGElement;

  beforeEach(() => {
    first = addDiagram('mermaid-first');
    second = addDiagram('mermaid-second');
    onRouteDidUpdate();
  });

  afterEach(() => {
    pressEscape();
    window.dispatchEvent(new MouseEvent('mouseup'));
    diagrams.splice(0).forEach((svg) => svg.remove());
  });

  it('opens a clicked diagram with the default transform', () => {
    first.dispatchEvent(new MouseEvent('click'));

    expect(isOpen()).toBe(true);
    expect(viewport().style.transform).toBe(RESET);
    expect(viewport().querySelector('#mermaid-first')).not.toBeNull();
  });

  it('does not carry zoom and pan from one diagram to the next', () => {
    first.dispatchEvent(new MouseEvent('click'));
    zoomIn(2);
    drag(0, 50);
    window.dispatchEvent(new MouseEvent('mouseup'));
    expect(viewport().style.transform).toBe('translate(50px, 0px) scale(1.4)');

    second.dispatchEvent(new MouseEvent('click'));

    expect(viewport().style.transform).toBe(RESET);
  });

  it('replaces the open diagram instead of stacking a second one', () => {
    first.dispatchEvent(new MouseEvent('click'));
    second.dispatchEvent(new MouseEvent('click'));

    expect(document.querySelectorAll('.mermaid-zoom-overlay')).toHaveLength(1);
    expect(viewport().children).toHaveLength(1);
    expect(viewport().querySelector('#mermaid-second')).not.toBeNull();
  });

  it('ends an unfinished drag when the lightbox closes', () => {
    first.dispatchEvent(new MouseEvent('click'));
    drag(0, 20);
    pressEscape(); // closed mid-drag, mouseup never arrives

    second.dispatchEvent(new MouseEvent('click'));
    window.dispatchEvent(new MouseEvent('mousemove', { clientX: 300, clientY: 300 }));

    expect(viewport().style.transform).toBe(RESET);
  });

  it('resets the transform and clears the cloned diagram on close', () => {
    first.dispatchEvent(new MouseEvent('click'));
    zoomIn(2);

    pressEscape();

    expect(isOpen()).toBe(false);
    expect(viewport().style.transform).toBe(RESET);
    expect(viewport().children).toHaveLength(0);
  });
});
