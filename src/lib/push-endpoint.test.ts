import { describe, expect, it } from "vitest";
import { isPublicPushEndpoint } from "./push-endpoint";

describe("adresa pro oznámení", () => {
  it.each([
    "https://fcm.googleapis.com/fcm/send/abc:def",
    "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://web.push.apple.com/abc",
    "https://wns2-par02p.notify.windows.com/w/?token=abc",
  ])("pustí službu prohlížeče: %s", (url) => {
    expect(isPublicPushEndpoint(url)).toBe(true);
  });

  it.each([
    "http://fcm.googleapis.com/fcm/send/abc",
    "https://127.0.0.1/",
    "https://0x7f000001/",
    "https://2130706433/",
    "https://169.254.169.254/latest/meta-data/",
    "https://[::1]/",
    "https://localhost/",
    "https://umami/api/send",
    "https://db.internal/",
    "https://db.internal./",
    "https://example.com:5432/",
    "https://user:pass@example.com/",
    "nesmysl",
  ])("odmítne: %s", (url) => {
    expect(isPublicPushEndpoint(url)).toBe(false);
  });
});
