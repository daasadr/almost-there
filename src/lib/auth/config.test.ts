import { describe, expect, it } from "vitest";
import { authConfig } from "./config";
import { endedLoginPath, isSessionCookie } from "./ended";

type JwtParams = Parameters<typeof authConfig.callbacks.jwt>[0];
type SessionParams = Parameters<typeof authConfig.callbacks.session>[0];

const jwt = (token: object, user?: object) =>
  authConfig.callbacks.jwt({ token, user } as unknown as JwtParams);

const issuedAt = (token: object) =>
  authConfig.callbacks.session({
    session: { user: {} },
    token,
  } as unknown as SessionParams).user.issuedAt;

describe("čas přihlášení v tokenu", () => {
  it("při přihlášení se zapíše", () => {
    const before = Math.floor(Date.now() / 1000);
    expect(jwt({}, { id: "u1" }).signedInAt).toBeGreaterThanOrEqual(before);
  });

  it("obnovení tokenu ho neposune, i když se posune iat", () => {
    // Tohle dělá Auth.js při každém požadavku. Kdyby se čas posunul,
    // ukradené přihlášení by přežilo změnu hesla.
    const token = jwt({ id: "u1", signedInAt: 1000, iat: 9999 });
    expect(token.signedInAt).toBe(1000);
    expect(issuedAt(token)).toBe(1000);
  });

  it("staršímu tokenu se zafixuje čas vydání", () => {
    const first = jwt({ id: "u1", iat: 5000 });
    expect(first.signedInAt).toBe(5000);
    expect(jwt({ ...first, iat: 9999 }).signedInAt).toBe(5000);
  });

  it("token bez jakéhokoliv času neplatí", () => {
    expect(issuedAt(jwt({ id: "u1" }))).toBe(0);
  });
});

describe("ukončené přihlášení", () => {
  it("vede na přihlášení se značkou pro proxy", () => {
    expect(endedLoginPath("cs")).toBe("/cs/login?ended=1");
  });

  it("pozná cookie s přihlášením i její díly, jiné nechá být", () => {
    expect(isSessionCookie("authjs.session-token")).toBe(true);
    expect(isSessionCookie("__Secure-authjs.session-token.1")).toBe(true);
    expect(isSessionCookie("__Host-authjs.csrf-token")).toBe(false);
    expect(isSessionCookie("demoGoal")).toBe(false);
  });
});
