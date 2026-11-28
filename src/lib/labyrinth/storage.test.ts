import { describe, expect, it } from "vitest";
import { hasAnything, walkToAdopt } from "./storage";
import { answer, emptyWalk, skip } from "./walk";

/**
 * Co se stane s rozdělaným průchodem při přihlášení.
 *
 * Nejčastější cesta celého labyrintu: člověk ho projde nepřihlášený,
 * vybere si cíl a teprve kvůli plánu se registruje. Kdyby se v tu
 * chvíli zahodilo, co před chvílí napsal, byla by to ta nejhorší
 * možná chyba — přijde o práci přesně ve chvíli, kdy se rozhodl
 * zůstat.
 */

const started = () =>
  answer(emptyWalk(), "crossroads", { mode: "for-fun" });

const withAnswer = () =>
  answer(started(), "good-day", { text: "Den, kdy jsme stavěli bunkr." });

describe("hasAnything", () => {
  it("prázdný průchod nic nenese", () => {
    expect(hasAnything(emptyWalk())).toBe(false);
  });

  it("i samotné přeskočení je stopa", () => {
    // Člověk už něco rozhodl, i když to bylo „tohle ne".
    expect(hasAnything(skip(emptyWalk(), "envy"))).toBe(true);
  });
});

describe("walkToAdopt", () => {
  it("vyhrává průchod z prohlížeče", () => {
    const browser = withAnswer();
    const account = started();

    const result = walkToAdopt({ browser, account });

    expect(result.from).toBe("browser");
    expect(result.walk).toBe(browser);
  });

  it("průchod z účtu se vezme, když v prohlížeči nic není", () => {
    const account = withAnswer();

    expect(walkToAdopt({ browser: null, account })).toEqual({
      walk: account,
      from: "account",
    });
  });

  it("prázdný průchod v prohlížeči nepřebije rozdělaný z účtu", () => {
    // Otevřít labyrint v jiném prohlížeči nesmí znamenat přijít
    // o rozdělané hledání.
    const account = withAnswer();

    expect(walkToAdopt({ browser: emptyWalk(), account }).from).toBe("account");
  });

  it("když není nic, začíná se načisto", () => {
    expect(walkToAdopt({ browser: null, account: null })).toEqual({
      walk: emptyWalk(),
      from: "none",
    });
  });
});
