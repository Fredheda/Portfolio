import { randomUUID } from 'node:crypto';
import { test, expect } from '@playwright/test';
import { humanTexts, modelCalls, resetBackend, runAgent } from '../helpers.js';

test.beforeEach(async ({ request }) => {
  await resetBackend(request);
});

test('memory is kept per thread', async ({ request }) => {
  const threadA = randomUUID();
  await runAgent(request, { threadId: threadA, text: 'my name is Ada' });
  await runAgent(request, { threadId: threadA, text: 'what is my name' });
  expect(humanTexts((await modelCalls(request)).at(-1))).toEqual(['my name is Ada', 'what is my name']);

  await runAgent(request, { threadId: randomUUID(), text: 'hello' });
  expect(humanTexts((await modelCalls(request)).at(-1))).toEqual(['hello']);
});
