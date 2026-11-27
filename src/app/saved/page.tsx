import type { Metadata } from "next";
import { SavedPlaces } from "@/features/saved/saved-places";

export const metadata: Metadata = {
  title: "Saved places",
  description: "View destinations saved in this browser's local demo.",
};

export default function SavedPage() {
  return <SavedPlaces />;
}
