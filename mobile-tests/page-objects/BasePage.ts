/**
 * Base class for every screen object.
 *
 * All waits are explicit: there is not a single fixed `sleep` in the suite.
 * `waitForDisplayed` polls the view hierarchy until the element shows up or the
 * timeout expires, which is what keeps these tests stable on a slow emulator.
 */
export const DEFAULT_TIMEOUT = 15_000;

export abstract class BasePage {
  /** Element resolved by resource-id (`#id`) or accessibility id (`~label`). */
  protected el(selector: string) {
    return $(selector);
  }

  /** Element resolved by its visible text (UiAutomator2 selector engine). */
  protected byText(text: string) {
    return $(`android=new UiSelector().text("${text}")`);
  }

  protected async tap(selector: string, timeout: number = DEFAULT_TIMEOUT): Promise<void> {
    const element = this.el(selector);
    await element.waitForDisplayed({ timeout });
    await element.click();
  }

  protected async typeInto(
    selector: string,
    value: string,
    timeout: number = DEFAULT_TIMEOUT,
  ): Promise<void> {
    const element = this.el(selector);
    await element.waitForDisplayed({ timeout });
    await element.clearValue();
    if (value.length > 0) {
      await element.setValue(value);
    }
  }

  protected async textOf(selector: string, timeout: number = DEFAULT_TIMEOUT): Promise<string> {
    const element = this.el(selector);
    await element.waitForDisplayed({ timeout });
    return (await element.getText()).trim();
  }

  /**
   * Scrolls the current screen up by one gesture.
   *
   * Used only when an element is known to live below the fold (the product
   * detail "Add to cart" button is), because tapping an off-screen element is a
   * silent no-op in UiAutomator2: the tap lands on coordinates 0,0.
   */
  protected async swipeUp(): Promise<void> {
    const { width, height } = await browser.getWindowSize();
    const x = Math.round(width / 2);
    await browser
      .action('pointer', { parameters: { pointerType: 'touch' } })
      .move({ x, y: Math.round(height * 0.72) })
      .down()
      .move({ x, y: Math.round(height * 0.32), duration: 400 })
      .up()
      .perform();
  }

  /** Blocks until the screen is really on screen. */
  async waitForScreen(selector: string, timeout: number = DEFAULT_TIMEOUT): Promise<void> {
    await this.el(selector).waitForDisplayed({ timeout });
  }
}
