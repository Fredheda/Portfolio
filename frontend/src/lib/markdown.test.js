import { describe, expect, it } from 'vitest';
import { normalizeMathDelimiters } from './markdown';

describe('normalizeMathDelimiters', () => {
  it('converts \\( \\) inline math to dollar signs', () => {
    expect(normalizeMathDelimiters('area is \\(\\pi r^2\\) here')).toBe('area is $\\pi r^2$ here');
  });

  it('handles display math that spans lines', () => {
    expect(normalizeMathDelimiters('\\[\na = b\n\\]')).toBe('$$\na = b\n$$');
  });
});
