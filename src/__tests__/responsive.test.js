import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/styles.css', 'utf8');
const html = readFileSync('index.html', 'utf8');

describe('works on every screen size', () => {
  it('the page can be zoomed and fits the screen (no maximum-scale, viewport-fit cover)', () => {
    expect(html).toContain('width=device-width, initial-scale=1');
    expect(html).not.toMatch(/maximum-scale|user-scalable=no/);
  });
  it('no longer hides the app on big screens', () => {
    expect(css).not.toMatch(/@media \(min-width: 769px\)\s*{\s*\.app\s*{\s*display:\s*none/);
    expect(readFileSync('src/main.jsx', 'utf8')).not.toContain('designed for mobile devices only');
  });
  it('has rules for watch, tablet, laptop and large screens', () => {
    for (const q of ['(max-width: 300px)', '(min-width: 640px)', '(min-width: 1024px)', '(min-width: 1440px)', '(prefers-reduced-motion: reduce)', '(hover: hover)']) expect(css).toContain(q);
  });
  it('the menu becomes a sidebar on laptops and the install manifest allows any orientation', () => {
    expect(css).toMatch(/min-width: 1024px\)[\s\S]*\.tabbar\s*{[^}]*flex-direction:\s*column/);
    expect(JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')).orientation).toBe('any');
  });
});
