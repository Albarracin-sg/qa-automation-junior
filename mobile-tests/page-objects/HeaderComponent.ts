import { DEFAULT_TIMEOUT } from './BasePage';

/**
 * App chrome shared by every screen: the top bar with the menu button and the
 * cart badge. Modelled as its own component object because every screen reuses
 * it, which is exactly the duplication a Page Object Model is meant to avoid.
 */
export class HeaderComponent {
  get menuButton() {
    return $('~View menu');
  }

  get cartButton() {
    return $('~View cart');
  }

  get cartBadge() {
    return $('#cartTV');
  }

  async openMenu(): Promise<void> {
    await this.menuButton.waitForDisplayed({ timeout: DEFAULT_TIMEOUT });
    await this.menuButton.click();
  }

  async openCart(): Promise<void> {
    await this.cartButton.waitForDisplayed({ timeout: DEFAULT_TIMEOUT });
    await this.cartButton.click();
  }

  /**
   * The app hides the whole badge container (`View.GONE`, not `INVISIBLE`) when
   * the cart is empty, so `null` means "zero items", not "element not found".
   */
  async getCartBadgeCount(): Promise<number | null> {
    const visible = await this.cartBadge.isDisplayed().catch(() => false);
    if (!visible) {
      return null;
    }
    const text = (await this.cartBadge.getText()).trim();
    return text === '' ? null : Number(text);
  }
}
