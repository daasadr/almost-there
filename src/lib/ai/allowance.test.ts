import { describe, expect, it } from "vitest";
import { planAllowanceRule } from "./allowance";

/**
 * Kdo dostane který limit nových plánů.
 *
 * Zkouška měla stejný limit jako předplatné a první zkoušející ho
 * použil na zkoušení, co aplikace snese. Chyba tady stojí buď peníze
 * za model, nebo platícího zákazníka, který nemůže založit cíl.
 */

const limits = { trialAllowance: 2, monthlyAllowance: 10 };

describe("limit nových plánů", () => {
  it("zkušební období má dva plány", () => {
    expect(planAllowanceRule({ status: "TRIAL", ...limits })).toEqual({
      allowed: 2,
      trial: true,
    });
  });

  it("placené i ručně přidělené předplatné má deset", () => {
    // Ručně přidělený přístup je ACTIVE se zdrojem COMPLIMENTARY.
    expect(planAllowanceRule({ status: "ACTIVE", ...limits })).toEqual({
      allowed: 10,
      trial: false,
    });
  });

  it("neplatící stav zkušební limit nedostane", () => {
    // Bez přístupu se cíl nezaloží vůbec; limit tu jen nesmí tvrdit
    // něco o zkoušce, kterou člověk nemá.
    expect(planAllowanceRule({ status: "CANCELED", ...limits }).trial).toBe(false);
  });
});
