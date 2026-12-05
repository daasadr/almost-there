import { describe, expect, it } from "vitest";
import cs from "../../../messages/cs.json";
import { genderedForm } from "../../../tests/genderless";

/**
 * Bezrodá čeština v profilu „O mně".
 *
 * Profil je místo, kde člověk mluví o sobě — a zrovna tady by „vyplnil
 * sis" nebo „musel bys" mluvilo k polovině lidí nejhlasitěji. Při psaní
 * se to stalo hned v prvním návrhu textů.
 */

type Tree = { [key: string]: string | Tree };

function strings(value: string | Tree, path: string): { path: string; text: string }[] {
  if (typeof value === "string") return [{ path, text: value }];
  return Object.entries(value).flatMap(([key, inner]) => strings(inner, `${path}.${key}`));
}

describe("čeština v profilu", () => {
  const plan = (cs as unknown as { plan: Record<string, Tree> }).plan;
  const pick = (section: string, prefix: string) =>
    Object.fromEntries(
      Object.entries(plan[section]).filter(([key]) => key.startsWith(prefix)),
    ) as Tree;

  const texts = [
    ...strings(plan.profile, "plan.profile"),
    ...strings(pick("form", "useProfile"), "plan.form"),
    ...strings(pick("form", "noProfile"), "plan.form"),
    ...strings(pick("detail", "useProfile"), "plan.detail"),
    ...strings(pick("settings", "profile"), "plan.settings"),
  ];

  it("najde texty, které má kontrolovat", () => {
    // Kdyby se oddíl přejmenoval, test by jinak tiše procházel nad ničím.
    expect(texts.length).toBeGreaterThan(30);
  });

  it.each(texts)("$path je bezrodý", ({ text }) => {
    expect(genderedForm(text)).toBeNull();
  });
});
