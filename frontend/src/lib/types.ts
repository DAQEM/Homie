export type NodeType =
  | "action"
  | "container"
  | "clock"
  | "search"
  | "todo"
  | "calendar"
  | "weather";

export type WallpaperPreset = "cupertino" | "aurora" | "solar" | "titanium";

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  email: string;
  avatarUrl: string;
  groups?: string[];
}

export interface AuthSessionResponse {
  oidcEnabled: boolean;
  authenticated: boolean;
  providerName: string;
  user: AuthUser | null;
}

export interface AppearancePreferences {
  wallpaper: WallpaperPreset;
  showIconLabels: boolean;
  reducedParallax: boolean;
}

export interface NodeHealthSignal {
  status: "up" | "degraded" | "down";
  code?: number;
  latencyMs: number;
  checkedAt: string;
  error?: string;
}

export interface WeatherHourlyPoint {
  time: string;
  temperature: number;
  code: number;
  isDay: boolean;
}

export interface WeatherDailyPoint {
  date: string;
  code: number;
  tempMax: number;
  tempMin: number;
}

export interface WeatherSignal {
  location: string;
  unit: "C" | "F";
  temperature: number;
  feelsLike: number;
  humidity: number;
  windSpeed: number;
  code: number;
  condition: string;
  isDay: boolean;
  tempHigh: number;
  tempLow: number;
  hourly: WeatherHourlyPoint[];
  daily: WeatherDailyPoint[];
  updatedAt: string;
  error?: string;
}

export interface ResponsiveRectOverride {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type VikunjaScope =
  | "all"
  | "today"
  | "upcoming"
  | "favorites"
  | "high_priority"
  | "project"
  | "label";

export interface VikunjaStatus {
  connected: boolean;
  integrationId?: string;
  label?: string;
  serverUrl?: string;
  frontendUrl?: string;
  username?: string;
  userId?: number;
  version?: string;
  lastSyncedAt?: string;
  taskCount: number;
  error?: string;
}

export interface VikunjaAccount extends VikunjaStatus {
  projects: VikunjaProject[];
  labels: VikunjaLabel[];
  tasks: VikunjaTask[];
}

export interface VikunjaProject {
  id: number;
  title: string;
  description?: string;
  identifier?: string;
  hex_color?: string;
  is_archived?: boolean;
  is_favorite?: boolean;
  parent_project_id?: number;
}

export interface VikunjaLabel {
  id: number;
  title: string;
  hex_color?: string;
}

export interface VikunjaUser {
  id: number;
  username: string;
  name?: string;
}

export interface VikunjaTask {
  id: number;
  title: string;
  description?: string;
  done: boolean;
  done_at?: string;
  priority: number;
  project_id: number;
  index: number;
  identifier?: string;
  hex_color?: string;
  is_favorite: boolean;
  due_date?: string;
  start_date?: string;
  end_date?: string;
  percent_done: number;
  labels?: VikunjaLabel[];
  assignees?: VikunjaUser[];
  created?: string;
  updated?: string;
  url?: string;
}

export interface VikunjaComment {
  id: number;
  comment: string;
  author?: VikunjaUser;
  created?: string;
  updated?: string;
}

export interface CalendarFeed {
  id: string;
  name: string;
  url: string;
  color: string;
  enabled?: boolean;
}

export interface CalendarFeedSyncResult {
  id: string;
  name: string;
  ok: boolean;
  error?: string;
  count: number;
}

export interface CalendarSyncStatus {
  lastSyncedAt: string;
  totalEvents: number;
  feeds: CalendarFeedSyncResult[];
}

export interface CalendarEvent {
  id: string;
  title: string;
  time: string;
  date?: string;
  color?: string;
  location?: string;
  description?: string;
  url?: string;
  isAllDay?: boolean;
  source?: "local" | "ical";
  feedId?: string;
  feedName?: string;
  startIso?: string;
  endIso?: string;
}

export interface WorldClockCity {
  name: string;
  timezone: string;
  flag?: string;
}

export interface NodeSettings {
  layouts?: Record<string, ResponsiveRectOverride>;
  color?: string;
  openInNewTab?: boolean;
  healthCheck?: boolean;
  healthIgnoreTLS?: boolean;
  location?: string;
  tempUnit?: "C" | "F";
  timezone?: string;
  flag?: string;
  clockFace?: "analog" | "digital";
  sweepSeconds?: boolean;
  cities?: WorldClockCity[];
  placeholder?: string;
  engineUrl?: string;
  vikunjaIntegrationId?: string;
  vikunjaFilter?: VikunjaScope;
  vikunjaProjectId?: number;
  vikunjaLabelId?: number;
  vikunjaDefaultProjectId?: number;
  vikunjaShowCompleted?: boolean;
  events?: CalendarEvent[];
  icalUrl?: string;
  calendarFeeds?: CalendarFeed[];
}

export interface Workspace {
  id: string;
  user_id?: string;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface DashboardNode {
  id: string;
  workspace_id: string;
  parent_id: string | null;
  sort_order: number;
  grid_x: number;
  grid_y: number;
  title: string;
  icon: string | null;
  node_type: NodeType;
  url: string | null;
  width: number;
  height: number;
  settings?: NodeSettings;
  created_at: string;
  updated_at: string;
}

export interface BootstrapPayload {
  workspaces: Workspace[];
  nodes: DashboardNode[];
  preferences?: Record<string, unknown>;
  signals: Record<string, unknown>;
}

export interface SignalDelta {
  key: string;
  value: unknown;
}

export interface NodeModalState {
  open: boolean;
  mode: "create" | "edit";
  id: string | null;
  parent_id: string | null;
  grid_x: number;
  grid_y: number;
  title: string;
  icon: string | null;
  node_type: NodeType;
  url: string;
  width: number;
  height: number;
  settings: NodeSettings;
}

export interface DragEndEventPayload {
  canceled?: boolean;
  operation?: {
    source?: { id?: string | number } | null;
    target?: { id?: string | number } | null;
  };
}

export type AppLibraryCategoryId = "dev" | "productivity" | "media" | "social" | "utilities";

export interface AppLibraryCategory {
  id: AppLibraryCategoryId;
  title: string;
  nodes: DashboardNode[];
}

export function generateUUID(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 16; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function getNodeIconSrc(node: DashboardNode): string | null {
  if (node.node_type !== "action") return null;
  if (node.icon && node.icon.trim() !== "") {
    return node.icon;
  }
  if (!node.url) return null;
  try {
    const parsed = new URL(node.url);
    return `/api/v1/icons/${encodeURIComponent(parsed.hostname)}`;
  } catch {
    return null;
  }
}

const APPLE_SQUIRCLE_PALETTES = [
  "linear-gradient(160deg, #1e293b 0%, #0f172a 100%)",
  "linear-gradient(160deg, #1d4ed8 0%, #1e1b4b 100%)",
  "linear-gradient(160deg, #0369a1 0%, #0c4a6e 100%)",
  "linear-gradient(160deg, #4338ca 0%, #1e1b4b 100%)",
  "linear-gradient(160deg, #6d28d9 0%, #2e1065 100%)",
  "linear-gradient(160deg, #047857 0%, #064e3b 100%)",
  "linear-gradient(160deg, #b45309 0%, #451a03 100%)",
  "linear-gradient(160deg, #be123c 0%, #4c0519 100%)",
  "linear-gradient(160deg, #334155 0%, #111827 100%)",
  "linear-gradient(160deg, #0f766e 0%, #134e4a 100%)",
];

function parseHexRGB(raw: string): [number, number, number] | null {
  let hex = raw.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(hex)) {
    hex = hex
      .split("")
      .map((c) => c + c)
      .join("");
  }
  if (!/^[0-9a-f]{6}$/i.test(hex)) return null;
  return [
    parseInt(hex.slice(0, 2), 16),
    parseInt(hex.slice(2, 4), 16),
    parseInt(hex.slice(4, 6), 16),
  ];
}

export function buildActionColorGradient(color: string): string {
  const rgb = parseHexRGB(color);
  if (!rgb) {
    return `linear-gradient(160deg, ${color} 0%, ${color} 100%)`;
  }
  const [r, g, b] = rgb;
  const topR = Math.round(r + (255 - r) * 0.14);
  const topG = Math.round(g + (255 - g) * 0.14);
  const topB = Math.round(b + (255 - b) * 0.14);
  const botR = Math.round(r * 0.52);
  const botG = Math.round(g * 0.52);
  const botB = Math.round(b * 0.52);
  return `linear-gradient(160deg, rgb(${topR}, ${topG}, ${topB}) 0%, rgb(${botR}, ${botG}, ${botB}) 100%)`;
}

export function getNodeBrandGradient(node: DashboardNode): string {
  const customColor = node.settings?.color?.trim();
  if (customColor) {
    return buildActionColorGradient(customColor);
  }

  const raw = (node.url || node.title || "").toLowerCase();
  if (raw.includes("github.com")) {
    return "linear-gradient(160deg, #2b3137 0%, #161b22 100%)";
  }
  if (raw.includes("youtube.com") || raw.includes("netflix.com")) {
    return "linear-gradient(160deg, #451219 0%, #1f090d 100%)";
  }
  if (raw.includes("reddit.com") || raw.includes("news.ycombinator.com")) {
    return "linear-gradient(160deg, #4a2010 0%, #220e07 100%)";
  }
  if (raw.includes("spotify.com") || raw.includes("whatsapp.com")) {
    return "linear-gradient(160deg, #0e3f26 0%, #071f13 100%)";
  }
  if (raw.includes("discord.com") || raw.includes("twitch.tv")) {
    return "linear-gradient(160deg, #2d2a6e 0%, #161438 100%)";
  }
  if (raw.includes("google.com") || raw.includes("gmail.com")) {
    return "linear-gradient(160deg, #28354a 0%, #151c28 100%)";
  }

  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    hash = (hash * 31 + raw.charCodeAt(i)) | 0;
  }
  return APPLE_SQUIRCLE_PALETTES[Math.abs(hash) % APPLE_SQUIRCLE_PALETTES.length];
}

export function categorizeActionNode(node: DashboardNode): AppLibraryCategoryId {
  const haystack = `${node.title} ${node.url ?? ""}`.toLowerCase();

  if (
    /github|gitlab|vercel|cloudflare|docker|kubernetes|aws|gcp|azure|localhost|127\.0\.0\.1|portainer|proxmox|grafana|prometheus|linear|sentry|npm|crates|go\.dev|stackoverflow/.test(
      haystack,
    )
  ) {
    return "dev";
  }

  if (
    /youtube|netflix|spotify|twitch|plex|jellyfin|music|video|podcast|soundcloud|primevideo|disney|letterboxd|imdb/.test(
      haystack,
    )
  ) {
    return "media";
  }

  if (
    /reddit|discord|x\.com|twitter|mastodon|bluesky|threads|whatsapp|telegram|signal|slack|linkedin|instagram|news\.ycombinator|hackernews/.test(
      haystack,
    )
  ) {
    return "social";
  }

  if (
    /gmail|mail|calendar|notion|figma|docs|drive|dropbox|icloud|obsidian|todo|linear|jira|confluence|openai|chatgpt|claude|anthropic|perplexity/.test(
      haystack,
    )
  ) {
    return "productivity";
  }

  return "utilities";
}
