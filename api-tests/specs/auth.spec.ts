import { expect, test } from '@playwright/test';

test.describe('API | Authentication', () => {
  test('TC-10 | login with invalid credentials returns 400', async ({ request }) => {
    const response = await request.post('/auth/login', {
      data: {
        username: 'not_a_real_user',
        password: 'not_a_real_password',
      },
    });

    // DummyJSON answers 400 here. Restful-Booker answers 200 with a
    // `reason: "Bad credentials"` body, which is why this suite does not use it:
    // a 200 on a rejected login is a trap for a negative test.
    expect(response.status()).toBe(400);

    const body = await response.json();
    expect(body.message).toBe('Invalid credentials');
  });
});
