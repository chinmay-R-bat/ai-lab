import type { Metadata } from "next";
import { LocalSettings } from "@/features/settings/local-settings";

export const metadata: Metadata = {
  title: "Settings",
  description: "Manage local Wayfinder demo preferences.",
};

export default function SettingsPage() {
  return <LocalSettings />;
}
