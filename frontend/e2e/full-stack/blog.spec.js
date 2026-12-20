import { expect, test } from '@playwright/test';
import { blogCalls, resetBlog } from '../helpers.js';

// The backend keeps its blog cache between tests, so each test that counts
// upstream calls uses a request nobody else made (a distinct limit value).
test.beforeEach(async ({ request }) => {
  await resetBlog(request);
});

test('lists posts through the web server with the backend token, not the browser header', async ({ request }) => {
  const response = await request.get('/api/blog/posts?limit=3', {
    headers: { authorization: 'Bearer attacker-token' },
  });
  expect(response.status()).toBe(200);
  const body = await response.json();
  expect(body.items[0].slug).toBe('hello-world');
  expect(JSON.stringify(body)).not.toContain('futureField');
  const calls = await blogCalls(request);
  expect(calls).toHaveLength(1);
  expect(calls[0].authorized).toBe(true);
});

test('streams media through the proxy with range support and never shows the blob URL', async ({ request }) => {
  const full = await request.get('/api/blog/posts/hello-world/media/m1');
  expect(full.status()).toBe(200);
  expect(full.headers()['content-type']).toContain('image/png');
  expect(full.headers()['x-content-type-options']).toBe('nosniff');
  expect(full.headers()['content-security-policy']).toContain('sandbox');
  expect(JSON.stringify(full.headers())).not.toContain('blog-blob');
  expect((await full.body()).length).toBe(64);

  const part = await request.get('/api/blog/posts/hello-world/media/m1', {
    headers: { range: 'bytes=0-9' },
  });
  expect(part.status()).toBe(206);
  expect(part.headers()['content-range']).toBe('bytes 0-9/64');
  expect((await part.body()).length).toBe(10);
});

test('paths outside the four blog routes never reach the backend', async ({ request }) => {
  for (const path of ['/api/blog/health', '/api/blog/posts/a/b/c', '/api/blog/posts/..%2f..%2fhealth']) {
    const response = await request.get(path);
    expect(response.status()).toBe(404);
    expect(await response.json()).toEqual({ error: 'not_found' });
  }
});
