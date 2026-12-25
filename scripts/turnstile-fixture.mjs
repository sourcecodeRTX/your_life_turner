// Production Turnstile keys are restricted to real hostnames. Keep the lazy
// script request, callbacks and hidden form field in the localhost tests.
export async function mockTurnstile(page) {
  await page.route(
    "https://challenges.cloudflare.com/turnstile/v0/api.js*",
    (route) =>
      route.fulfill({
        contentType: "application/javascript",
        body: `window.turnstile = {
        render(widget, options) {
          const field = document.createElement("input");
          field.type = "hidden";
          field.name = "cf-turnstile-response";
          widget.append(field);
          window.failVerification = () => {
            field.value = "";
            options["error-callback"]("110200");
          };
          window.verify = () => {
            field.value = "local-test";
            options.callback();
          };
          window.verify();
          return "local";
        },
        reset() { window.verify(); }
      };`,
      }),
  );
}
