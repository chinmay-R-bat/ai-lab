export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type Table<Row, Insert = Partial<Row>, Update = Partial<Insert>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

type ProfileRow = {
  id: string;
  display_name: string | null;
  locale: string | null;
  preferred_currency: string | null;
  default_travel_pace: string | null;
  default_traveller_count: number | null;
  created_at: string;
  updated_at: string;
};

type TripRow = {
  id: string;
  owner_id: string;
  title: string;
  planning_mode: string;
  origin_name: string;
  start_date: string | null;
  end_date: string | null;
  duration_days: number;
  destination_timezone: string | null;
  traveller_count: number;
  budget_amount: number;
  budget_currency: string;
  budget_scope: string;
  travel_pace: string;
  status: string;
  legacy_local_id: string | null;
  current_snapshot: Json;
  created_at: string;
  updated_at: string;
};

type RevisionRow = {
  id: string;
  trip_id: string;
  revision_number: number;
  snapshot: Json;
  change_metadata: Json;
  actor_id: string | null;
  created_at: string;
};

type ShareLinkRow = {
  id: string;
  trip_id: string;
  owner_id: string;
  token_hash: string;
  include_budget: boolean;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<ProfileRow>;
      trips: Table<TripRow>;
      trip_destinations: Table<Record<string, Json | string | number | null>>;
      trip_days: Table<Record<string, Json | string | number | null>>;
      itinerary_items: Table<Record<string, Json | string | number | null>>;
      transport_legs: Table<Record<string, Json | string | number | null>>;
      budget_items: Table<Record<string, Json | string | number | null>>;
      trip_revisions: Table<RevisionRow>;
      share_links: Table<ShareLinkRow>;
    };
    Views: Record<string, never>;
    Functions: {
      merge_profile_preferences: {
        Args: {
          p_preferred_currency: string;
          p_default_travel_pace: string;
          p_default_traveller_count: number;
        };
        Returns: ProfileRow[];
      };
      save_trip_snapshot: {
        Args: {
          p_trip_id: string;
          p_snapshot: Json;
          p_expected_updated_at?: string | null;
          p_legacy_local_id?: string | null;
          p_change_metadata?: Json;
        };
        Returns: Array<{ trip_id: string; updated_at: string; revision_number: number }>;
      };
      import_trip_snapshot: {
        Args: { p_legacy_local_id: string; p_snapshot: Json };
        Returns: Array<{ trip_id: string; imported: boolean }>;
      };
      resolve_trip_share: {
        Args: { p_token_hash: string };
        Returns: Json;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
