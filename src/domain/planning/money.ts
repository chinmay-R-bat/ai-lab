import {
  CurrencyConversionSchema,
  MoneySchema,
  type CurrencyConversion,
  type CurrencyCode,
  type DataStatus,
  type Money,
  type MoneyBasis,
} from "@/domain/planning/schemas";

type DecimalParts = {
  coefficient: bigint;
  scale: number;
};

function parseDecimal(value: string): DecimalParts {
  if (!/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value)) {
    throw new Error(`Invalid decimal amount: ${value}`);
  }
  const negative = value.startsWith("-");
  const unsigned = negative ? value.slice(1) : value;
  const [whole, fraction = ""] = unsigned.split(".");
  const coefficient = BigInt(`${whole}${fraction}`) * (negative ? -1n : 1n);
  return { coefficient, scale: fraction.length };
}

function powerOfTen(exponent: number) {
  return 10n ** BigInt(exponent);
}

function alignDecimals(left: DecimalParts, right: DecimalParts) {
  const scale = Math.max(left.scale, right.scale);
  return {
    left: left.coefficient * powerOfTen(scale - left.scale),
    right: right.coefficient * powerOfTen(scale - right.scale),
    scale,
  };
}

function formatDecimal(coefficient: bigint, scale: number) {
  if (coefficient === 0n) return "0";
  const negative = coefficient < 0n;
  const digits = (negative ? -coefficient : coefficient)
    .toString()
    .padStart(scale + 1, "0");
  if (scale === 0) return `${negative ? "-" : ""}${digits}`;

  const whole = digits.slice(0, -scale);
  const fraction = digits.slice(-scale).replace(/0+$/, "");
  return `${negative ? "-" : ""}${whole}${fraction ? `.${fraction}` : ""}`;
}

export function addDecimals(left: string, right: string) {
  const aligned = alignDecimals(parseDecimal(left), parseDecimal(right));
  return formatDecimal(aligned.left + aligned.right, aligned.scale);
}

export function compareDecimals(left: string, right: string) {
  const aligned = alignDecimals(parseDecimal(left), parseDecimal(right));
  return aligned.left === aligned.right ? 0 : aligned.left < aligned.right ? -1 : 1;
}

export function multiplyDecimalByInteger(value: string, multiplier: number) {
  if (!Number.isSafeInteger(multiplier)) {
    throw new Error("Decimal multiplier must be a safe integer.");
  }
  const decimal = parseDecimal(value);
  return formatDecimal(decimal.coefficient * BigInt(multiplier), decimal.scale);
}

export function multiplyDecimals(left: string, right: string) {
  const leftParts = parseDecimal(left);
  const rightParts = parseDecimal(right);
  return formatDecimal(
    leftParts.coefficient * rightParts.coefficient,
    leftParts.scale + rightParts.scale,
  );
}

export function roundDecimal(value: string, decimalPlaces: number) {
  if (!Number.isInteger(decimalPlaces) || decimalPlaces < 0 || decimalPlaces > 12) {
    throw new Error("Decimal places must be an integer from 0 to 12.");
  }
  const decimal = parseDecimal(value);
  if (decimal.scale <= decimalPlaces) return formatDecimal(decimal.coefficient, decimal.scale);

  const discardedPlaces = decimal.scale - decimalPlaces;
  const divisor = powerOfTen(discardedPlaces);
  const quotient = decimal.coefficient / divisor;
  const remainder = decimal.coefficient % divisor;
  const absoluteRemainder = remainder < 0n ? -remainder : remainder;
  const rounded =
    absoluteRemainder * 2n >= divisor
      ? quotient + (decimal.coefficient < 0n ? -1n : 1n)
      : quotient;
  return formatDecimal(rounded, decimalPlaces);
}

export function currencyDecimalPlaces(currency: CurrencyCode) {
  const parsed = MoneySchema.shape.currency.safeParse(currency);
  if (!parsed.success) throw new Error("Unsupported ISO currency code.");
  const decimalPlaces = new Intl.NumberFormat("en", {
    style: "currency",
    currency,
  }).resolvedOptions().maximumFractionDigits;
  if (decimalPlaces === undefined) {
    throw new Error(`Currency precision is unavailable for ${currency}.`);
  }
  return decimalPlaces;
}

export function addMoney(left: Money, right: Money): Money {
  const leftParsed = MoneySchema.parse(left);
  const rightParsed = MoneySchema.parse(right);
  if (leftParsed.currency !== rightParsed.currency) {
    throw new Error("Cannot add money with different currencies without conversion.");
  }
  if (leftParsed.basis !== rightParsed.basis) {
    throw new Error("Cannot add money with different bases.");
  }
  const sources = [...new Set([leftParsed.source, rightParsed.source].filter(Boolean))];
  return MoneySchema.parse({
    amount: addDecimals(leftParsed.amount, rightParsed.amount),
    currency: leftParsed.currency,
    basis: leftParsed.basis,
    status: combineStatuses(leftParsed.status, rightParsed.status),
    source: sources.length ? sources.join("; ") : undefined,
    fetchedAt: latestTimestamp(leftParsed.fetchedAt, rightParsed.fetchedAt),
  });
}

export function compareMoney(left: Money, right: Money) {
  const leftParsed = MoneySchema.parse(left);
  const rightParsed = MoneySchema.parse(right);
  if (leftParsed.currency !== rightParsed.currency) {
    throw new Error("Cannot compare money with different currencies without conversion.");
  }
  if (leftParsed.basis !== rightParsed.basis) {
    throw new Error("Cannot compare money with different bases.");
  }
  return compareDecimals(leftParsed.amount, rightParsed.amount);
}

export function normalizeMoneyToGroup(
  money: Money,
  context: { travellerCount: number; durationDays: number; quantity?: number | null },
): Money {
  const parsed = MoneySchema.parse(money);
  const multiplier = basisMultiplier(parsed.basis, context);
  return MoneySchema.parse({
    ...parsed,
    amount: multiplyDecimalByInteger(parsed.amount, multiplier),
    basis: "whole_group",
  });
}

export function convertMoney(money: Money, input: CurrencyConversion): Money {
  const parsed = MoneySchema.parse(money);
  const conversion = CurrencyConversionSchema.parse(input);
  if (parsed.currency !== conversion.fromCurrency) {
    throw new Error(
      `Conversion rate starts at ${conversion.fromCurrency}, not ${parsed.currency}.`,
    );
  }
  const converted = roundDecimal(
    multiplyDecimals(parsed.amount, conversion.rate),
    currencyDecimalPlaces(conversion.toCurrency),
  );
  return MoneySchema.parse({
    amount: converted,
    currency: conversion.toCurrency,
    basis: parsed.basis,
    status: combineStatuses(parsed.status, conversion.status),
    source: `${parsed.source ? `${parsed.source}; ` : ""}${conversion.source} rate effective ${conversion.effectiveDate}`,
    fetchedAt: conversion.fetchedAt ?? parsed.fetchedAt,
  });
}

function basisMultiplier(
  basis: MoneyBasis,
  context: { travellerCount: number; durationDays: number; quantity?: number | null },
) {
  if (basis === "whole_group") return 1;
  if (basis === "per_person") return positiveCount(context.travellerCount, "traveller count");
  if (basis === "per_day") return positiveCount(context.durationDays, "duration in days");
  if (context.quantity === undefined || context.quantity === null) {
    throw new Error("A per-item amount requires an explicit quantity.");
  }
  return positiveCount(context.quantity, "item quantity");
}

function positiveCount(value: number, label: string) {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new Error(`${label} must be a positive safe integer.`);
  }
  return value;
}

function combineStatuses(left: DataStatus, right: DataStatus): DataStatus {
  if (left === "unavailable" || right === "unavailable") {
    throw new Error("Unavailable values cannot be used in money arithmetic.");
  }
  if (left === "mock" || right === "mock") return "mock";
  if (left === "stale" || right === "stale") return "stale";
  if (left === "estimated" || right === "estimated") return "estimated";
  if (left === "user_provided" || right === "user_provided") return "user_provided";
  return "verified";
}

function latestTimestamp(left?: string, right?: string) {
  if (!left) return right;
  if (!right) return left;
  return Date.parse(left) >= Date.parse(right) ? left : right;
}
