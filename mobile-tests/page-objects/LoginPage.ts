import { BasePage, DEFAULT_TIMEOUT } from './BasePage';
import { HeaderComponent } from './HeaderComponent';

export class LoginPage extends BasePage {
  readonly header = new HeaderComponent();

  get screenTitle() {
    return $('#loginTV');
  }

  get usernameInput() {
    return $('#nameET');
  }

  get passwordInput() {
    return $('#passwordET');
  }

  get submitButton() {
    return $('~Tap to login with given credentials');
  }

  get usernameError() {
    return $('#nameErrorTV');
  }

  get passwordError() {
    return $('#passwordErrorTV');
  }

  /** Drawer entry. It carries its own accessibility label, so no text matching. */
  get menuEntry() {
    return $('~Login Menu Item');
  }

  async open(): Promise<void> {
    await this.header.openMenu();
    await this.menuEntry.waitForDisplayed({ timeout: DEFAULT_TIMEOUT });
    await this.menuEntry.click();
    await this.waitForScreen('#nameET');
  }

  async fillCredentials(username: string, password: string): Promise<void> {
    await this.typeInto('#nameET', username);
    await this.typeInto('#passwordET', password);
  }

  /** Fills the form the way a user does: by tapping the listed account. */
  async selectListedUser(accessibilityLabel: string): Promise<void> {
    const listedUser = $(`~${accessibilityLabel}`);
    await listedUser.waitForDisplayed({ timeout: DEFAULT_TIMEOUT });
    await listedUser.click();
  }

  async submit(): Promise<void> {
    await this.submitButton.waitForDisplayed({ timeout: DEFAULT_TIMEOUT });
    await this.submitButton.click();
  }
}
