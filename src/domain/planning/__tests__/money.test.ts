import { describe, expect, it } from "vitest";
import {
  addDecimals,
  addMoney,
  compareMoney,
  convertMoney,
  currencyDecimalPlaces,
  multiplyDecimalByInteger,
  normalizeMoneyToGroup,
  roundDecimal,
} from "@/domain/planning/money";
import { money } from "./fixtures";

describe("decimal-safe money arithmetic", () => {
  it("adds decimal values without binary floating-point drift", () => {
    expect(addDecimals("0.1", "0.2")).toBe("0.3");
    expect(addMoney(money("0.1"), money("0.2")).amount).toBe("0.3");
  });

  it("compares decimal amounts at different scales", () => {
    expect(compareMoney(money("1.020"), money("1.02"))).toBe(0);
    expect(compareMoney(money("1.019"), money("1.02"))).toBe(-1);
  });

  it("rejects addition across currencies or explicit bases", () => {
    expect(() => addMoney(money("1"), money("1", { currency: "USD" }))).toThrow(
      /different currencies/,
    );
    expect(() =>
      addMoney(money("1"), money("1", { basis: "per_person" })),
    ).toThrow(/different bases/);
  });

  it("multiplies per-person, per-day and per-item amounts only with known quantities", () => {
    expect(
      normalizeMoneyToGroup(
        money("12.50", { basis: "per_person" }),
        { travellerCount: 3, durationDays: 2 },
      ).amount,
    ).toBe("37.5");
    expect(
      normalizeMoneyToGroup(
        money("8", { basis: "per_day" }),
        { travellerCount: 2, durationDays: 4 },
      ).amount,
    ).toBe("32");
    expect(() =>
      normalizeMoneyToGroup(
        money("5", { basis: "per_item" }),
        { travellerCount: 2, durationDays: 4 },
      ),
    ).toThrow(/explicit quantity/);
    expect(
      normalizeMoneyToGroup(
        money("5", { basis: "per_item" }),
        { travellerCount: 2, durationDays: 4, quantity: 3 },
      ).amount,
    ).toBe("15");
  });

  it("converts only with an explicit matching dated rate and currency precision", () => {
    const converted = convertMoney(money("100.05"), {
      fromCurrency: "INR",
      toCurrency: "EUR",
      rate: "0.9",
      effectiveDate: "2026-09-01",
      source: "Synthetic test FX rate",
      status: "estimated",
    });
    expect(converted.amount).toBe("90.05");
    expect(converted.currency).toBe("EUR");
    expect(converted.status).toBe("estimated");
    expect(converted.source).toContain("2026-09-01");
    expect(currencyDecimalPlaces("JPY")).toBe(0);
    expect(currencyDecimalPlaces("BHD")).toBe(3);
    expect(() =>
      convertMoney(money("10"), {
        fromCurrency: "USD",
        toCurrency: "EUR",
        rate: "0.9",
        effectiveDate: "2026-09-01",
        source: "Synthetic test FX rate",
        status: "mock",
      }),
    ).toThrow(/not INR/);
  });

  it("rounds positive and negative decimals half away from zero", () => {
    expect(roundDecimal("1.005", 2)).toBe("1.01");
    expect(roundDecimal("-1.005", 2)).toBe("-1.01");
    expect(roundDecimal("2.4", 0)).toBe("2");
  });

  it("multiplies arbitrary decimal strings by safe integers", () => {
    expect(multiplyDecimalByInteger("123456789012345.67", 3)).toBe(
      "370370367037037.01",
    );
  });
});
