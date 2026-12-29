import { Example } from "@/features/Query/types/querySubmission";

// User Prefs
export type PrefObject = {
  name?: string;
  pref_value: string | number;
  possible_values: string[] | number[];
  time_created?: string;
  time_updated?: string;
  pref_data_type?: string;
}

export type PreferencesContainer = {
  user_id: string;
  preferences: Preferences;
}

export type Preferences = {
  [key:string]: PrefObject;
  result_sort: PrefObject;
  results_per_page: PrefObject;
  graph_layout: PrefObject;
  path_show_count: PrefObject;
  evidence_sort: PrefObject;
  evidence_per_page: PrefObject;
}

export type PrefType = "results" | "evidence" | "graphs";
export type PrefKey = "result_sort" | "results_per_page" | "graph_layout" 
| "path_show_count" | "evidence_sort" | "evidence_per_page";

export type User = {
  data: null;
  deleted: boolean;
  email: string;
  id: string;
  name: string;
  profile_pic_url: string;
  time_created: string;
  time_updated: string;
}

// API keys. The key itself is only ever returned by the create endpoint; everything else
// carries key_display, a truncated form safe to show.
export type ApiKey = {
  id: string;
  user_id: string;
  name: string;
  key_display: string;
  time_created: string;
  time_last_used: string | null;
  time_revoked: string | null;
}

export type CreateApiKeyResponse = {
  api_key: ApiKey;
  key: string;
}

export type Session = {
  auth_provider: string;
  id: number;
  linked_from: string | null;
  time_session_created: string;
  time_session_updated: string;
  time_token_created: string;
  token: string;
  user_id: string;
}

export type SessionStatus = {
  status: number;
  session: Session;
  user: User;
}

export type Config = {
  cached_queries: Example[];
  gaID: string;
  gtmID?: string;
  include_canvas?: boolean;
  include_hashed_parameters: boolean;
  include_lookup: boolean;
  include_pathfinder: boolean;
  include_projects: boolean;
  include_query_status_polling: boolean;
  include_summarization: boolean;
  name_resolver: {
    endpoint: string;
  };
  // Optional so a backend that predates this entry still yields a valid config.
  publication_metadata?: {
    endpoint: string;
  };
  social_providers: Record<string, SocialProvider>;
  show_novelty_boost: boolean;
  // Absent when the backend has no summarizer configured.
  summarizer?: {
    endpoint: string;
  };
}

export type SocialProvider = {
  auth_uri?: string;
  client_id: string;
  logout_uri?: string;
  redirect_uri: string;
  scope?: string;
  token_uri: string;
  user_data_uri?: string;
}

export type UserState = {
  currentUser?: User | null; 
  currentPrefs: Preferences;
  currentConfig: Config | null;
}
