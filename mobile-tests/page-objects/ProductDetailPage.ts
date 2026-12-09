import { BasePage, DEFAULT_TIMEOUT } from './BasePage';
import { HeaderComponent } from './HeaderComponent';

export class ProductDetailPage extends BasePage {
  readonly header = new HeaderComponent();

  get title() {
    return $('#productTV');
  }

  get productImage() {
    return $('~Displays selected product');
  }

  get price() {
    return $('#priceTV');
  }

  get quantity() {
    return $('#noTV');
  }

  get addToCartButton() {
    return $('#cartBt');
  }

  get colorSelector() {
    return $('~Displays available colors of selected product');
  }

  async waitForDetail(): Promise<void> {
    await this.productImage.waitForDisplayed({ timeout: DEFAULT_TIMEOUT });
    await this.addToCartButton.waitForExist({ timeout: DEFAULT_TIMEOUT });
  }

  /**
   * "Add to cart" sits below the fold, and UiAutomator2 reports it with bounds
   * [0,0][0,0] until it is actually on screen. Tapping it there is a silent
   * no-op, so we scroll first and only then click.
   */
  async addToCart(): Promise<void> {
    if (!(await this.addToCartButton.isDisplayed().catch(() => false))) {
      await this.swipeUp();
    }
    await this.addToCartButton.waitForDisplayed({ timeout: DEFAULT_TIMEOUT });
    await this.addToCartButton.click();
  }

  async priceText(): Promise<string> {
    return this.textOf('#priceTV');
  }

  async titleText(): Promise<string> {
    return this.textOf('#productTV');
  }
}
