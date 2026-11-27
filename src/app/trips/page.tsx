import type { Metadata } from "next";
import { MyTrips } from "@/features/trips/my-trips";

export const metadata: Metadata = {
  title: "My trips",
  description: "Browse the Wayfinder local demo itinerary collection.",
};

export default function MyTripsPage() {
  return <MyTrips />;
}
