import { describe, expect, it } from 'vitest';
import { lookupRoute } from '../../routeLookup.js';

const routeMeta = {
  '/': { title: 'Home' },
  '/blog': { title: 'Blog' },
};

describe('lookupRoute', () => {
  it('never matches a property every object inherits', () => {
    for (const key of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf']) {
      expect(lookupRoute(routeMeta, key), key).toBeUndefined();
    }
  });
});
