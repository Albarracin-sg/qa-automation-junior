import { expect } from '@wdio/globals';
import { CartPage } from '../page-objects/CartPage';
import { CatalogPage } from '../page-objects/CatalogPage';
import { HeaderComponent } from '../page-objects/HeaderComponent';
import { ProductDetailPage } from '../page-objects/ProductDetailPage';
import { products } from '../test-data';

/** TC-05 and TC-06: cart state changes. */
describe('Mobile | Cart', () => {
  let catalogPage: CatalogPage;
  let detailPage: ProductDetailPage;
  let cartPage: CartPage;
  let header: HeaderComponent;

  beforeEach(async () => {
    await browser.reloadSession();
    catalogPage = new CatalogPage();
    detailPage = new ProductDetailPage();
    cartPage = new CartPage();
    header = new HeaderComponent();
  });

  async function addFirstProductToCart(): Promise<void> {
    await catalogPage.waitForCatalog();
    await catalogPage.openFirstProduct();
    await detailPage.waitForDetail();
    await detailPage.addToCart();
  }

  it('TC-05 | adding a product updates the cart badge', async () => {
    await catalogPage.waitForCatalog();
    expect(await header.getCartBadgeCount()).toBeNull();

    await addFirstProductToCart();

    await browser.waitUntil(async () => (await header.getCartBadgeCount()) === 1, {
      timeout: 10_000,
      timeoutMsg: 'Cart badge never showed 1 item after adding the product',
    });
  });

  it('TC-06 | the cart lists the added product and can be emptied', async () => {
    await addFirstProductToCart();

    await header.openCart();
    await cartPage.waitForCart();

    await expect(cartPage.screenTitle).toHaveText(products.labels.cartTitle);
    await expect(cartPage.itemsList).toBeDisplayed();
    await expect(cartPage.itemsCount).toHaveText('1 Items');

    await cartPage.removeFirstItem();

    await cartPage.waitForEmptyCart();
    await expect(cartPage.emptyTitle).toHaveText(products.labels.emptyCart);
  });
});
