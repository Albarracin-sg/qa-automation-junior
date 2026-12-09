import { expect } from '@wdio/globals';
import { CatalogPage } from '../page-objects/CatalogPage';
import { LoginPage } from '../page-objects/LoginPage';
import { products, users } from '../test-data';

/**
 * TC-01, TC-02 and TC-03.
 *
 * Every test starts from a brand new Appium session, so none of them depends on
 * the state left behind by the previous one.
 */
describe('Mobile | Login', () => {
  let loginPage: LoginPage;
  let catalogPage: CatalogPage;

  beforeEach(async () => {
    await browser.reloadSession();
    loginPage = new LoginPage();
    catalogPage = new CatalogPage();
  });

  it('TC-01 | logs in with a valid account and lands on the catalog', async () => {
    await loginPage.open();
    await loginPage.fillCredentials(users.valid.username, users.valid.password);
    await loginPage.submit();

    await catalogPage.waitForCatalog();
    await expect(catalogPage.screenTitle).toHaveText(products.labels.catalogTitle);
  });

  it('TC-02 | blocks login when both fields are empty', async () => {
    await loginPage.open();
    await loginPage.submit();

    await expect(loginPage.usernameError).toBeDisplayed();
    await expect(loginPage.usernameError).toHaveText(users.empty.expectedUsernameError);
  });

  it('TC-02b | blocks login when only the password is empty', async () => {
    await loginPage.open();
    await loginPage.fillCredentials(users.valid.username, '');
    await loginPage.submit();

    await expect(loginPage.passwordError).toBeDisplayed();
    await expect(loginPage.passwordError).toHaveText(users.empty.expectedPasswordError);
  });

  it('TC-03 | rejects a locked-out account', async () => {
    await loginPage.open();
    await loginPage.fillCredentials(users.lockedOut.username, users.lockedOut.password);
    await loginPage.submit();

    await expect(loginPage.passwordError).toBeDisplayed();
    await expect(loginPage.passwordError).toHaveText(users.lockedOut.expectedError);
  });
});
