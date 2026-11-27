export type TripMode = "known" | "discover";
export type DateMode = "dates" | "flexible";
export type Pace = "relaxed" | "balanced" | "packed";
export type BudgetScope = "whole_trip" | "per_person";

export type TripRequestDraft = {
  mode: TripMode;
  origin: string;
  destinationId: string;
  dateMode: DateMode;
  startDate: string;
  endDate: string;
  days: string;
  travellers: string;
  budget: string;
  currency: string;
  budgetScope: BudgetScope;
  includeOriginTransport: boolean;
  pace: Pace;
  transport: string;
  accommodation: string;
  interests: string[];
  customInterests: string;
  accessibility: string;
  dietary: string;
  mustSee: string;
  avoid: string;
  notes: string;
};

export type TripRequestErrors = Partial<
  Record<keyof TripRequestDraft | "dateRange", string>
>;

export const initialTripRequest: TripRequestDraft = {
  mode: "known",
  origin: "",
  destinationId: "",
  dateMode: "flexible",
  startDate: "",
  endDate: "",
  days: "",
  travellers: "2",
  budget: "",
  currency: "INR",
  budgetScope: "whole_trip",
  includeOriginTransport: false,
  pace: "balanced",
  transport: "No preference",
  accommodation: "Standard",
  interests: [],
  customInterests: "",
  accessibility: "",
  dietary: "",
  mustSee: "",
  avoid: "",
  notes: "",
};
