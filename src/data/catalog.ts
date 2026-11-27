import type { Place } from "@/domain/planning/schemas";

export type CatalogDestination = {
  id: string;
  name: string;
  country: string;
  region: string;
  timezone: string;
  coordinates: { latitude: number; longitude: number };
  interests: string[];
  image: string;
  imageAlt: string;
  durationRange: { minimum: number; maximum: number };
  exampleBudget: { amount: string; currency: "INR" };
};

export type CatalogAttraction = Place & {
  destinationId: string;
  interests: string[];
  durationMinutes: number;
  openingHours: "mock-unspecified" | "mock-specified";
};

export const mockDestinations: CatalogDestination[] = [
  {
    id: "venice",
    name: "Venice",
    country: "Italy",
    region: "Veneto",
    timezone: "Europe/Rome",
    coordinates: { latitude: 45.4408, longitude: 12.3155 },
    interests: ["History & culture", "Art", "Architecture", "Food"],
    image: "/images/venice.jpg",
    imageAlt: "Venetian canal with old waterside buildings",
    durationRange: { minimum: 3, maximum: 7 },
    exampleBudget: { amount: "74000", currency: "INR" },
  },
  {
    id: "cinque-terre",
    name: "Cinque Terre",
    country: "Italy",
    region: "Liguria",
    timezone: "Europe/Rome",
    coordinates: { latitude: 44.1461, longitude: 9.6439 },
    interests: ["Nature", "Photography", "Food", "Beaches"],
    image: "/images/cinque-terre.jpg",
    imageAlt: "Colourful seaside villages along the Cinque Terre coast",
    durationRange: { minimum: 4, maximum: 8 },
    exampleBudget: { amount: "86000", currency: "INR" },
  },
  {
    id: "santorini",
    name: "Santorini",
    country: "Greece",
    region: "Cyclades",
    timezone: "Europe/Athens",
    coordinates: { latitude: 36.3932, longitude: 25.4615 },
    interests: ["Beaches", "Photography", "Food", "Nature"],
    image: "/images/santorini.jpg",
    imageAlt: "Whitewashed buildings above the Aegean Sea",
    durationRange: { minimum: 3, maximum: 7 },
    exampleBudget: { amount: "92000", currency: "INR" },
  },
  {
    id: "lake-como",
    name: "Lake Como",
    country: "Italy",
    region: "Lombardy",
    timezone: "Europe/Rome",
    coordinates: { latitude: 45.9855, longitude: 9.2617 },
    interests: ["Nature", "Photography", "Architecture", "Wellness"],
    image: "/images/lake-como.jpg",
    imageAlt: "Mountain lake in northern Italy",
    durationRange: { minimum: 3, maximum: 6 },
    exampleBudget: { amount: "81000", currency: "INR" },
  },
  {
    id: "dubai",
    name: "Dubai",
    country: "United Arab Emirates",
    region: "Dubai",
    timezone: "Asia/Dubai",
    coordinates: { latitude: 25.2048, longitude: 55.2708 },
    interests: ["Architecture", "Food", "Shopping", "Photography"],
    image: "/images/dubai.jpg",
    imageAlt: "Dubai skyline across the city",
    durationRange: { minimum: 3, maximum: 7 },
    exampleBudget: { amount: "105000", currency: "INR" },
  },
];

export const mockAttractions: CatalogAttraction[] = [
  attraction("venice-rialto", "venice", "Rialto Market area", "Neighbourhood", 45.4387, 12.3358, ["Food", "History & culture"], 75),
  attraction("venice-san-marco", "venice", "Piazza San Marco", "Architecture", 45.4341, 12.3387, ["Art", "Architecture", "History & culture"], 90),
  attraction("venice-dorsoduro", "venice", "Dorsoduro", "Local life", 45.4274, 12.3264, ["Art", "Photography", "Food"], 120),
  attraction("venice-canal", "venice", "Cannaregio canal walk", "Neighbourhood", 45.4465, 12.3272, ["Photography", "Food"], 60),

  attraction("cinque-monterosso", "cinque-terre", "Monterosso promenade", "Beach", 44.1465, 9.6532, ["Beaches", "Nature", "Photography"], 90),
  attraction("cinque-vernazza", "cinque-terre", "Vernazza harbour", "Neighbourhood", 44.1354, 9.6845, ["Food", "Photography"], 90),
  attraction("cinque-manarola", "cinque-terre", "Manarola lanes", "Neighbourhood", 44.1078, 9.7291, ["Nature", "Photography"], 75),
  attraction("cinque-corniglia", "cinque-terre", "Corniglia viewpoints", "Viewpoint", 44.1197, 9.7086, ["Nature", "Photography"], 90),

  attraction("santorini-oia", "santorini", "Oia lanes", "Neighbourhood", 36.4618, 25.3753, ["Photography", "Beaches"], 90),
  attraction("santorini-fira", "santorini", "Fira promenade", "Local life", 36.4166, 25.4306, ["Food", "Photography"], 90),
  attraction("santorini-akrotiri", "santorini", "Akrotiri lookout", "Viewpoint", 36.3566, 25.4034, ["Nature", "Photography"], 120),
  attraction("santorini-red-beach", "santorini", "Red Beach area", "Beach", 36.3458, 25.4229, ["Beaches", "Nature"], 90),

  attraction("como-promenade", "lake-como", "Como waterfront", "Promenade", 45.9863, 9.2602, ["Nature", "Photography", "Wellness"], 75),
  attraction("como-brunate", "lake-como", "Brunate viewpoint", "Viewpoint", 45.8175, 9.0922, ["Nature", "Photography"], 120),
  attraction("como-villa", "lake-como", "Como garden quarter", "Garden", 45.9913, 9.2146, ["Nature", "Architecture"], 90),

  attraction("dubai-creek", "dubai", "Dubai Creek quarter", "History", 25.2635, 55.3007, ["History & culture", "Food", "Photography"], 90),
  attraction("dubai-downtown", "dubai", "Downtown skyline walk", "Architecture", 25.1972, 55.2744, ["Architecture", "Photography"], 90),
  attraction("dubai-old-souk", "dubai", "Al Fahidi and souk lanes", "Shopping", 25.2634, 55.2969, ["Shopping", "History & culture", "Food"], 120),
];

function attraction(
  id: string,
  destinationId: string,
  name: string,
  category: string,
  latitude: number,
  longitude: number,
  interests: string[],
  durationMinutes: number,
): CatalogAttraction {
  return {
    id,
    destinationId,
    provider: "wayfinder-mock-catalog",
    providerId: id,
    name,
    category,
    coordinates: { latitude, longitude },
    interests,
    durationMinutes,
    openingHours: "mock-unspecified",
    status: "mock",
    source: "Wayfinder synthetic demo catalog",
  };
}
