import { z } from "zod";
import type { CurrencyProvider, CurrencyResult, ProviderResult } from "@/providers/contracts";
import { providerFetchJson } from "@/providers/http";
import { CurrencyCodeSchema } from "@/domain/planning/schemas";

const FrankfurterSchema = z.object({
  amount: z.number().optional(),
  base: z.string(),
  date: z.string(),
  quote: z.string().optional(),
  rate: z.union([z.number(), z.string()]).optional(),
});
const FrankfurterRatesSchema = z.object({
  amount: z.number().optional(),
  base: z.string(),
  date: z.string(),
  rates: z.record(z.string(), z.union([z.number(), z.string()])),
});

export class FrankfurterCurrencyProvider implements CurrencyProvider {
  async convert(input: {
    from: string;
    to: string;
  }): Promise<ProviderResult<CurrencyResult>> {
    const base = CurrencyCodeSchema.safeParse(input.from.toUpperCase());
    const quote = CurrencyCodeSchema.safeParse(input.to.toUpperCase());
    if (!base.success || !quote.success) {
      return { status: "unavailable", message: "Currency codes must be valid ISO 4217 codes." };
    }
    if (base.data === quote.data) {
      return {
        status: "success",
        data: {
          base: base.data,
          quote: quote.data,
          rate: "1",
          effectiveDate: new Date().toISOString().slice(0, 10),
          status: "verified",
          provider: "frankfurter",
          fetchedAt: new Date().toISOString(),
        },
      };
    }
    const baseUrl = (process.env.FRANKFURTER_BASE_URL ?? "https://api.frankfurter.dev/v2").replace(/\/$/, "");
    const url = `${baseUrl}/rate/${encodeURIComponent(base.data)}/${encodeURIComponent(quote.data)}`;

    const response = await providerFetchJson({
      url: url.toString(),
      cacheKey: `frankfurter:${base.data}:${quote.data}`,
      cacheTtlMs: 6 * 60 * 60 * 1000,
      retryOnTransient: false,
    });
    if (response.status === "unavailable") return response;
    const singlePair = FrankfurterSchema.safeParse(response.data);
    let rate: number | null = null;
    let effectiveDate = "";
    if (singlePair.success) {
      const rawRate = singlePair.data.rate;
      rate = typeof rawRate === "string" ? Number(rawRate) : rawRate ?? null;
      effectiveDate = singlePair.data.date;
      if (
        singlePair.data.base.toUpperCase() !== base.data ||
        singlePair.data.quote?.toUpperCase() !== quote.data
      ) {
        return { status: "unavailable", message: "Frankfurter returned a rate for a different currency pair." };
      }
    } else {
      const ratesResponse = FrankfurterRatesSchema.safeParse(response.data);
      if (ratesResponse.success) {
        if (ratesResponse.data.base.toUpperCase() !== base.data) {
          return { status: "unavailable", message: "Frankfurter returned rates for a different base currency." };
        }
        const rawRate = ratesResponse.data.rates[quote.data];
        rate = typeof rawRate === "string" ? Number(rawRate) : rawRate ?? null;
        effectiveDate = ratesResponse.data.date;
      }
    }
    if (rate === null || !Number.isFinite(rate) || rate <= 0) {
      return { status: "unavailable", message: "The requested reference rate is unavailable." };
    }
    return {
      status: "success",
      data: {
        base: base.data,
        quote: quote.data,
        rate: String(rate),
        effectiveDate,
        status: "verified",
        provider: "frankfurter",
        fetchedAt: new Date().toISOString(),
      },
    };
  }
}
