// Capture policy for private schedule evidence. Redaction affects only the
// cloned DOM / screenshot rendering, never the live form or retry payload.
export async function captureScheduleDom(page, privateValues = []) {
  const capture = await page.evaluate(() => {
    const main = document.querySelector("main");
    if (!main)
      return {
        at: new Date().toISOString(),
        hasMain: false,
        dom: "<main-not-present />",
      };
    const copy = main.cloneNode(true);
    copy
      .querySelectorAll("script,style,input[type=hidden],input[type=password]")
      .forEach((e) => e.remove());
    copy.querySelectorAll("input").forEach((e) => e.removeAttribute("value"));
    copy.querySelectorAll("textarea").forEach((e) => {
      e.textContent = "";
      e.value = "";
      e.removeAttribute("value");
    });
    copy.querySelectorAll("[data-private]").forEach((e) => {
      e.textContent = "[redacted]";
    });
    return { at: new Date().toISOString(), hasMain: true, dom: copy.outerHTML };
  });
  for (const value of privateValues)
    if (value) capture.dom = capture.dom.replaceAll(value, "[redacted]");
  return capture;
}

export async function captureScheduleScreenshot(page, file) {
  return page.screenshot({
    path: file,
    fullPage: true,
    timeout: 5000,
    animations: "disabled",
    caret: "hide",
    mask: [
      page.locator(
        '#timeOff-reason, textarea, input[type="password"], input[type="email"], input[type="hidden"], [data-private]',
      ),
    ],
    maskColor: "#000000",
  });
}
