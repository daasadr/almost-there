import { beforeEach, describe, expect, it, vi } from "vitest";

const findUnique = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db", () => ({ db: { user: { findUnique } } }));

import { isSessionLive } from "./session";

const at = (seconds: number) => new Date(seconds * 1000);

describe("platnost přihlášení", () => {
  // Složené závorky schválně: vrácenou funkci by Vitest zavolal jako úklid.
  beforeEach(() => {
    findUnique.mockReset();
  });

  it("platí, když heslo od přihlášení nikdo neměnil", async () => {
    findUnique.mockResolvedValue({ sessionsValidFrom: at(1000), deletedAt: null });
    expect(await isSessionLive("u1", 2000)).toBe(true);
  });

  it("po změně hesla neplatí", async () => {
    findUnique.mockResolvedValue({ sessionsValidFrom: at(3000), deletedAt: null });
    expect(await isSessionLive("u1", 2000)).toBe(false);
  });

  it("smazaný ani neexistující účet přihlášený není", async () => {
    findUnique.mockResolvedValue({ sessionsValidFrom: at(1000), deletedAt: at(1500) });
    expect(await isSessionLive("u1", 2000)).toBe(false);
    findUnique.mockResolvedValue(null);
    expect(await isSessionLive("u1", 2000)).toBe(false);
  });

  it("výpadek databáze nikoho neodhlásí", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    findUnique.mockRejectedValue(new Error("db"));
    expect(await isSessionLive("u1", 2000)).toBe(true);
    log.mockRestore();
  });
});
