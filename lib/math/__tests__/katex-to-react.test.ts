import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { renderLatexToReact } from '@/lib/math/katex-to-react';

describe('renderLatexToReact', () => {
  it('merender ekspresi aljabar dan pecahan ke markup KaTeX + MathML secara sinkron', () => {
    const node = renderLatexToReact('\\frac{x^2 + 1}{2}', false);
    expect(node).not.toBeNull();

    const html = renderToStaticMarkup(node);
    expect(html).toContain('class="katex"');
    expect(html).toContain('<math');
    expect(html).toContain('<mfrac>');
  });

  it('merender bentuk akar dengan elemen SVG dan notasi logaritma basis Indonesia', () => {
    const sqrtNode = renderLatexToReact('\\sqrt{\\frac{x^2 + 1}{y}}', true);
    const sqrtHtml = renderToStaticMarkup(sqrtNode);
    expect(sqrtHtml).toContain('katex-display');
    expect(sqrtHtml).toContain('<svg');
    expect(sqrtHtml).toContain('<path');

    const logNode = renderLatexToReact('{}^{\\text{2}}\\log(x)', false);
    const logHtml = renderToStaticMarkup(logNode);
    expect(logHtml).toContain('log');
    expect(logHtml).toContain('<msup>');
  });

  it('merender matriks dan entitas teks khusus dengan aman', () => {
    const matrixNode = renderLatexToReact('\\begin{pmatrix}1 & 2\\\\3 & 4\\end{pmatrix}', true);
    const matrixHtml = renderToStaticMarkup(matrixNode);
    expect(matrixHtml).toContain('<mtable');

    const textNode = renderLatexToReact('\\text{a < b \\& c > d}', false);
    const textHtml = renderToStaticMarkup(textNode);
    expect(textHtml).toContain('a\u00a0&lt;\u00a0b\u00a0&amp;\u00a0c\u00a0&gt;\u00a0d');
  });

  it('mengembalikan null untuk LaTeX kosong atau tidak valid', () => {
    expect(renderLatexToReact('', false)).toBeNull();
    expect(renderLatexToReact('\\frac{1}', false)).toBeNull();
  });
});
