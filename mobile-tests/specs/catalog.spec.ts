import { expect } from '@wdio/globals';
import { CatalogPage } from '../page-objects/CatalogPage';
import { ProductDetailPage } from '../page-objects/ProductDetailPage';
import { products } from '../test-data';

/** TC-04: catalog -> product detail navigation. */
describe('Mobile | Catalog navigation', () => {
  let catalogPage: CatalogPage;
  let detailPage: ProductDetailPage;

  beforeEach(async () => {
    await browser.reloadSession();
    catalogPage = new CatalogPage();
    detailPage = new ProductDetailPage();
  });

  it('TC-04 | opens the product detail from the catalog grid', async () => {
    await catalogPage.waitForCatalog();
    await catalogPage.openFirstProduct();
    await detailPage.waitForDetail();

    await expect(detailPage.productImage).toBeDisplayed();
    await expect(detailPage.title).toHaveText(products.firstProduct.title);
    await expect(detailPage.price).toHaveText(products.firstProduct.price);
  });
});
