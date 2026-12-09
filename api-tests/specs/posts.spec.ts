import { expect, test } from '@playwright/test';
import { validateSchema } from '../../shared/json-schema';
import createdPostSchema from '../schemas/created-post.schema.json' with { type: 'json' };
import errorSchema from '../schemas/error.schema.json' with { type: 'json' };
import postSchema from '../schemas/post.schema.json' with { type: 'json' };

/** Contract from the assignment: no response may take longer than this. */
const RESPONSE_BUDGET_MS = 1500;

test.describe('API | Posts', () => {
  test('TC-07 | GET a post returns 200, a JSON contract and answers under 1.5s', async ({
    request,
  }) => {
    const startedAt = Date.now();
    const response = await request.get('/posts/1');
    const elapsed = Date.now() - startedAt;

    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/json');

    const body = await response.json();
    const { valid, errors } = validateSchema(postSchema, body);
    expect(valid, errors).toBe(true);

    expect(elapsed, `GET /posts/1 took ${elapsed}ms`).toBeLessThan(RESPONSE_BUDGET_MS);
  });

  test('TC-08 | POST creates a post using data generated at runtime', async ({ request }) => {
    // Dynamic data: a new value on every run, so a cached response can never
    // make this test pass by accident.
    const uniqueTitle = `QA automation probe ${Date.now()}`;
    const payload = {
      title: uniqueTitle,
      body: 'Created by the automated API suite',
      userId: 7,
    };

    const response = await request.post('/posts/add', { data: payload });
    expect(response.status()).toBe(201);

    const body = await response.json();
    expect(body.title).toBe(uniqueTitle);
    expect(body.userId).toBe(payload.userId);

    const { valid, errors } = validateSchema(createdPostSchema, body);
    expect(valid, errors).toBe(true);
  });

  test('TC-09 | GET a missing post returns 404 with a structured error', async ({ request }) => {
    const response = await request.get('/posts/99999999');
    expect(response.status()).toBe(404);

    const body = await response.json();
    const { valid, errors } = validateSchema(errorSchema, body);
    expect(valid, errors).toBe(true);
    expect(body.message).toContain('not found');
  });
});
