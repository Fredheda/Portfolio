import { describe, expect, it } from 'vitest';
import raw from '../../content/site-content.json';
import { contentSchema } from './content';

describe('site content', () => {
  it('parses the real content file', () => {
    expect(() => contentSchema.parse(raw)).not.toThrow();
  });

  it('ships no [draft] marker in any text', () => {
    expect(JSON.stringify(contentSchema.parse(raw))).not.toContain('[draft]');
  });
});
