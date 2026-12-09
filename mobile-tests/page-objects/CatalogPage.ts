import { BasePage, DEFAULT_TIMEOUT } from './BasePage';
import { HeaderComponent } from './HeaderComponent';

export class CatalogPage extends BasePage {
  readonly header = new HeaderComponent();

  get screenTitle() {
    return $('#productTV');
  }

  get productList() {
    return $('#productRV');
  }

  /**
   * The catalog is populated asynchronously from the app's local database, so
   * waiting for the list container is not enough: we wait until at least one
   * product row has been rendered.
   */
  async waitForCatalog(): Promise<void> {
    await this.screenTitle.waitForDisplayed({ timeout: DEFAULT_TIMEOUT });
    await browser.waitUntil(async () => (await $$('#titleTV')).length > 0, {
      timeout: 20_000,
      timeoutMsg: 'Catalog stayed empty: no product rows were rendered',
    });
  }

  /**
   * Opens the first product of the grid.
   *
   * The clickable node in a catalog row is the product *image*, not the title:
   * tapping the title text is a no-op in this app. Selecting by position keeps
   * the locator free of XPath and of colour-variant suffixes.
   */
  async openFirstProduct(): Promise<void> {
    const list = this.productList;
    await list.waitForDisplayed({ timeout: DEFAULT_TIMEOUT });

    const images = await list.$$('#productIV');
    if (images.length === 0) {
      throw new Error('Catalog rendered no clickable product images');
    }
    await images[0].click();
  }

  async firstProductTitle(): Promise<string> {
    const titles = await $$('#titleTV');
    return (await titles[0].getText()).trim();
  }
}
