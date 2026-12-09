import { BasePage, DEFAULT_TIMEOUT } from './BasePage';
import { HeaderComponent } from './HeaderComponent';

export class CartPage extends BasePage {
  readonly header = new HeaderComponent();

  /** On this screen the toolbar title is "My Cart". */
  get screenTitle() {
    return $('#productTV');
  }

  get itemsList() {
    return $('#productRV');
  }

  get emptyState() {
    return $('#noItemCL');
  }

  get emptyTitle() {
    return $('#noItemTitleTV');
  }

  get removeButton() {
    return $('#removeBt');
  }

  get itemsCount() {
    return $('#itemsTV');
  }

  get totalPrice() {
    return $('#totalPriceTV');
  }

  async waitForCart(): Promise<void> {
    await this.screenTitle.waitForDisplayed({ timeout: DEFAULT_TIMEOUT });
  }

  async waitForEmptyCart(): Promise<void> {
    await this.emptyState.waitForDisplayed({ timeout: DEFAULT_TIMEOUT });
  }

  async removeFirstItem(): Promise<void> {
    await this.removeButton.waitForDisplayed({ timeout: DEFAULT_TIMEOUT });
    await this.removeButton.click();
  }
}
