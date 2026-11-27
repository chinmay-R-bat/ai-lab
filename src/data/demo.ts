export type Destination = {
  id: string;
  name: string;
  country: string;
  region: string;
  image: string;
  imageAlt: string;
  description: string;
  bestFor: string[];
  interests: string[];
  exampleBudget: number;
  duration: number;
  editorialNote: string;
};

export type Activity = {
  id: string;
  dayNumber?: number;
  time: string;
  title: string;
  place: string;
  category: string;
  duration: number;
  cost: number | null;
  note: string;
};

export type DemoTrip = {
  id: string;
  destinationId: string;
  title: string;
  dateLabel: string;
  updatedLabel: string;
  travellers: number;
  budget: number;
  currency: string;
  duration: number;
  status: "Ready to explore" | "Draft";
  image: string;
  imageAlt: string;
  activities: Activity[];
};

export const demoDestinations: Destination[] = [
  {
    id: "cinque-terre",
    name: "Cinque Terre",
    country: "Italy",
    region: "The Italian Riviera",
    image: "/images/cinque-terre.jpg",
    imageAlt: "Colourful seaside villages along the Cinque Terre coast",
    description:
      "Five hillside villages, coastal paths and long lunches by the Ligurian Sea.",
    bestFor: ["Coastal walks", "Slow mornings", "Local food"],
    interests: ["Nature", "Food", "Photography"],
    exampleBudget: 86000,
    duration: 5,
    editorialNote: "A gentler pace suits the steep village lanes.",
  },
  {
    id: "venice",
    name: "Venice",
    country: "Italy",
    region: "Veneto, Italy",
    image: "/images/venice.jpg",
    imageAlt: "Venetian canal with old waterside buildings",
    description:
      "A city made for wandering, from quiet canals to small neighbourhood cafés.",
    bestFor: ["Art & history", "Architecture", "Food"],
    interests: ["Art", "History", "Food"],
    exampleBudget: 74000,
    duration: 4,
    editorialNote: "Explore a quieter sestiere between landmark visits.",
  },
  {
    id: "santorini",
    name: "Santorini",
    country: "Greece",
    region: "Cyclades, Greece",
    image: "/images/santorini.jpg",
    imageAlt: "Whitewashed buildings above the Aegean Sea in Santorini",
    description:
      "Whitewashed lanes, volcanic views and unhurried evenings above the caldera.",
    bestFor: ["Sea views", "Photography", "Easy days"],
    interests: ["Beaches", "Photography", "Food"],
    exampleBudget: 92000,
    duration: 5,
    editorialNote: "Plan for the island's hills and allow time between villages.",
  },
  {
    id: "lake-como",
    name: "Lake Como",
    country: "Italy",
    region: "Lombardy, Italy",
    image: "/images/lake-como.jpg",
    imageAlt: "Mountain lake in northern Italy surrounded by green hills",
    description:
      "Lakeside promenades, mountain air and picturesque towns reached by water.",
    bestFor: ["Nature", "Scenic ferries", "Relaxed stays"],
    interests: ["Nature", "Architecture", "Photography"],
    exampleBudget: 81000,
    duration: 4,
    editorialNote: "Ferry schedules and availability are not included in this demo.",
  },
  {
    id: "dubai",
    name: "Dubai",
    country: "United Arab Emirates",
    region: "United Arab Emirates",
    image: "/images/dubai.jpg",
    imageAlt: "Dubai skyline viewed from across the city",
    description:
      "A modern city break balancing contemporary architecture and old creek-side quarters.",
    bestFor: ["Architecture", "City energy", "Food"],
    interests: ["Architecture", "Food", "Shopping"],
    exampleBudget: 105000,
    duration: 4,
    editorialNote: "Outdoor plans depend on season; no live weather is shown.",
  },
];

export const demoTrips: DemoTrip[] = [
  {
    id: "demo-venice",
    destinationId: "venice",
    title: "A few days in Venice",
    dateLabel: "12 – 16 September 2026",
    updatedLabel: "Edited yesterday",
    travellers: 2,
    budget: 74000,
    currency: "INR",
    duration: 4,
    status: "Ready to explore",
    image: "/images/venice.jpg",
    imageAlt: "Canal-side buildings in Venice",
    activities: [
      {
        id: "rialto",
        time: "09:30",
        title: "Ease into the Rialto",
        place: "Rialto Market area",
        category: "Neighbourhood",
        duration: 75,
        cost: null,
        note: "A flexible morning walk; current market hours are not verified.",
      },
      {
        id: "san-marco",
        time: "11:30",
        title: "Piazza San Marco",
        place: "San Marco",
        category: "Architecture",
        duration: 90,
        cost: 0,
        note: "Allow time to take in the square and its surrounding lanes.",
      },
      {
        id: "dorsoduro",
        time: "14:00",
        title: "A slow afternoon in Dorsoduro",
        place: "Dorsoduro",
        category: "Local life",
        duration: 120,
        cost: null,
        note: "A neighbourhood suggestion, not a timed reservation.",
      },
    ],
  },
  {
    id: "demo-cinque-terre",
    destinationId: "cinque-terre",
    title: "A slower Cinque Terre",
    dateLabel: "4 – 9 October 2026",
    updatedLabel: "Edited 3 days ago",
    travellers: 2,
    budget: 86000,
    currency: "INR",
    duration: 5,
    status: "Ready to explore",
    image: "/images/cinque-terre.jpg",
    imageAlt: "Colourful villages on the Cinque Terre coast",
    activities: [
      {
        id: "manarola",
        time: "10:00",
        title: "Find the lanes of Manarola",
        place: "Manarola",
        category: "Neighbourhood",
        duration: 90,
        cost: null,
        note: "A flexible village walk; trail access is not checked.",
      },
      {
        id: "vernazza",
        time: "12:30",
        title: "Lunch by the harbour",
        place: "Vernazza",
        category: "Food",
        duration: 90,
        cost: null,
        note: "Restaurant prices and availability are not included.",
      },
    ],
  },
  {
    id: "demo-santorini",
    destinationId: "santorini",
    title: "Santorini, at your pace",
    dateLabel: "18 – 23 October 2026",
    updatedLabel: "Edited 5 days ago",
    travellers: 2,
    budget: 92000,
    currency: "INR",
    duration: 5,
    status: "Ready to explore",
    image: "/images/santorini.jpg",
    imageAlt: "Whitewashed buildings above the Aegean Sea",
    activities: [
      {
        id: "oia",
        time: "09:30",
        title: "A morning wander through Oia",
        place: "Oia",
        category: "Neighbourhood",
        duration: 90,
        cost: null,
        note: "A flexible walk; opening hours and crowd conditions are not checked.",
      },
      {
        id: "fira",
        time: "13:00",
        title: "Take the long way around Fira",
        place: "Fira",
        category: "Local life",
        duration: 120,
        cost: null,
        note: "Keep some breathing room for the island's hills.",
      },
    ],
  },
  {
    id: "demo-lake-como",
    destinationId: "lake-como",
    title: "A lakeside pause in Como",
    dateLabel: "7 – 11 September 2026",
    updatedLabel: "Edited last week",
    travellers: 2,
    budget: 81000,
    currency: "INR",
    duration: 4,
    status: "Ready to explore",
    image: "/images/lake-como.jpg",
    imageAlt: "A mountain lake framed by green hills",
    activities: [
      {
        id: "como-promenade",
        time: "10:00",
        title: "A lakeside promenade",
        place: "Como waterfront",
        category: "Outdoors",
        duration: 75,
        cost: null,
        note: "A flexible stroll. Ferry times and conditions are not connected.",
      },
      {
        id: "brunate",
        time: "13:00",
        title: "An afternoon above the lake",
        place: "Brunate",
        category: "Scenic view",
        duration: 120,
        cost: null,
        note: "Transport and access details need checking before travel.",
      },
    ],
  },
  {
    id: "demo-dubai",
    destinationId: "dubai",
    title: "Dubai, old and new",
    dateLabel: "2 – 6 November 2026",
    updatedLabel: "Edited 2 weeks ago",
    travellers: 2,
    budget: 105000,
    currency: "INR",
    duration: 4,
    status: "Ready to explore",
    image: "/images/dubai.jpg",
    imageAlt: "Dubai skyline at dusk",
    activities: [
      {
        id: "creek",
        time: "10:00",
        title: "Explore the creek-side quarter",
        place: "Dubai Creek",
        category: "History",
        duration: 90,
        cost: null,
        note: "A neighbourhood idea; current venue access is not checked.",
      },
      {
        id: "architecture",
        time: "15:00",
        title: "A closer look at the city skyline",
        place: "Downtown Dubai",
        category: "Architecture",
        duration: 90,
        cost: null,
        note: "This sample does not include tickets or entry availability.",
      },
    ],
  },
  {
    id: "draft-santorini",
    destinationId: "santorini",
    title: "Santorini, at your pace",
    dateLabel: "Dates to be decided",
    updatedLabel: "Draft · Edited last week",
    travellers: 2,
    budget: 92000,
    currency: "INR",
    duration: 5,
    status: "Draft",
    image: "/images/santorini.jpg",
    imageAlt: "White buildings above the sea in Santorini",
    activities: [],
  },
];

export const demoBudgetItems = [
  { label: "Stay", amount: 32000 },
  { label: "Food & cafés", amount: 18000 },
  { label: "Local transport", amount: 9000 },
  { label: "Experiences", amount: 11000 },
  { label: "Buffer", amount: 4000 },
];

export const formatINR = (amount: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);

export function formatCurrency(amount: number, currency: string) {
  return new Intl.NumberFormat("en", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

export function getDestination(destinationId: string) {
  return demoDestinations.find((destination) => destination.id === destinationId);
}

export function getTrip(tripId: string) {
  return (
    demoTrips.find((trip) => trip.id === tripId) ??
    demoTrips.find((trip) => trip.destinationId === tripId)
  );
}
