// Types shared by the Electron main process, the preload script and the renderer.

import type { ModulesApi } from './modules';
import type { MatchRecord, ScreenPreview, ScreenReadStatus, SkillshotData, SkillshotLiveState } from './skillshot';
import type { SkillCollection } from './skillshotCollection';
import type { ArcConditions } from './arcConditions';
import type { ArcLiveState, ArcSettings } from './arcRaiders';
import type { DbdData, DbdPatchNote, DbdPopularList, DbdSettingsPatch, DbdState } from './dbd';
import type { AiChatState, AiCliInfo, AiClient, AiProvider, McpInfo } from './ai';

export type { McpInfo } from './ai';
import type {
  FnDisplay,
  FnDrop,
  FnSquadState,
  FnInventory,
  FnLiveState,
  FnMapState,
  FnChestSpot,
  FnSavedRoute,
  FnStop,
  FnMatchRecord,
  FnRoute,
  FnScreenPreview,
  FnScreenStatus,
  FnShopItem,
  FnShopState,
  FnStatsState,
  FortniteSettings,
} from './fortnite';

export type Channel = 'stable' | 'beta';

/** always = shown whenever a game runs; popup = hidden until the popup hotkey; monitor = normal window on another display. */
export type OverlayMode = 'always' | 'popup' | 'monitor';

export type HotkeyAction = 'popup' | 'pick1' | 'pick2' | 'nextRound' | 'endMatch' | 'huntList' | 'fnChest' | 'arcCard' | 'arcSay' | 'arcRaid';

export const HOTKEY_ACTIONS: HotkeyAction[] = ['popup', 'pick1', 'pick2', 'nextRound', 'endMatch', 'huntList', 'fnChest', 'arcCard', 'arcSay', 'arcRaid'];

/** Default bindings. Next round is Alt+N, not Alt+R: the NVIDIA overlay owns Alt+R on many PCs. */
export const DEFAULT_HOTKEYS: Record<HotkeyAction, string> = {
  popup: 'Alt+S',
  pick1: 'Alt+1',
  pick2: 'Alt+2',
  nextRound: 'Alt+N',
  endMatch: 'Alt+E',
  huntList: 'Alt+H',
  fnChest: 'Alt+C',
  arcCard: 'Alt+X',
  arcSay: 'Alt+V',
  arcRaid: 'Alt+T',
};

export type GameLaunchAction = 'overlay' | 'window' | 'nothing';

export interface Point {
  x: number;
  y: number;
}

export interface OverlaySettings {
  mode: OverlayMode;
  /** Overlay opacity while not being interacted with, 0.3-1. */
  idleOpacity: number;
  /** Top-left of the corner overlay in screen coordinates; null = top right of the primary display. */
  position: Point | null;
  /** Display for "second monitor" mode; null = the first non-primary display. */
  monitorDisplayId: number | null;
  /** Also open the overlay for games without a dedicated module. */
  allGames: boolean;
}

export interface StartupSettings {
  /** Start with the OS, hidden in the tray (installed builds only). */
  launchAtLogin: boolean;
  /** What happens when a supported game launches. */
  onGameLaunch: GameLaunchAction;
  /** Closing the main window keeps ShotCaller running in the tray. */
  closeToTray: boolean;
}

export interface SkillshotSettings {
  /** Soft sound cue when skill advice appears. */
  offerSound: boolean;
  /** Read-only memory reader for live values (own player only). Off by default: ban risk. */
  memoryReader: boolean;
  /** Read the offered skills off the screen (a copy of a small strip, offline). On by default. */
  screenReader: boolean;
  /** Size of the corner overlay card, 0.8-1.5 (1 = normal). */
  cardScale: number;
}

export interface PrivacySettings {
  /** Send anonymous crash reports (error message + stack, app version, OS). Off by default. */
  crashReports: boolean;
}

export type PopupCorner = 'bottom-right' | 'top-right' | 'bottom-left' | 'top-left';

export interface PopupSettings {
  /** Show the unlock card. */
  enabled: boolean;
  sound: boolean;
  /** 0-1. */
  volume: number;
  corner: PopupCorner;
}

export type LibraryView = 'grid' | 'list';

/** Ask AI (Phase D2): the local MCP server for outside AI apps, and the in-app chat. Each has its own switch. */
export interface McpSettings {
  /** Let outside AI apps (Claude Desktop, Claude Code, Antigravity) connect. Off by default. */
  enabled: boolean;
  /** Let the AI change things in ShotCaller (save/edit builds, overlay advice). Off: read only. */
  allowActions: boolean;
  /** The in-app chat. Off by default. */
  chat: boolean;
  /** Which installed AI the chat runs. */
  provider: AiProvider;
  /** Open a small chat window on the second monitor while DbD runs. */
  chatMonitor: boolean;
  /** "Let AI make modules" (Phase M1): the modules_ tools for making and editing modules. Off by default. */
  modules: boolean;
  /** Safe mode: every AI module stays off (their files are kept). */
  modulesSafeMode: boolean;
}

export interface Settings {
  channel: Channel;
  popups: PopupSettings;
  libraryView: LibraryView;
  privacy: PrivacySettings;
  overlay: OverlaySettings;
  /** Electron accelerators, e.g. "Alt+S". Empty string = unbound. */
  hotkeys: Record<HotkeyAction, string>;
  /** Only register the global hotkeys while a game is running or the overlay is showing. */
  hotkeysOnlyInGame: boolean;
  startup: StartupSettings;
  skillshot: SkillshotSettings;
  fortnite: FortniteSettings;
  arc: ArcSettings;
  mcp: McpSettings;
}

export interface SettingsPatch {
  channel?: Channel;
  popups?: Partial<PopupSettings>;
  libraryView?: LibraryView;
  overlay?: Partial<OverlaySettings>;
  hotkeys?: Partial<Record<HotkeyAction, string>>;
  hotkeysOnlyInGame?: boolean;
  startup?: Partial<StartupSettings>;
  privacy?: Partial<PrivacySettings>;
  skillshot?: Partial<SkillshotSettings>;
  fortnite?: Partial<Omit<FortniteSettings, 'card' | 'monitor' | 'mapLayer'>> & {
    card?: Partial<FortniteSettings['card']>;
    monitor?: Partial<FortniteSettings['monitor']>;
    mapLayer?: Partial<FortniteSettings['mapLayer']>;
  };
  arc?: Partial<ArcSettings>;
  mcp?: Partial<McpSettings>;
}

// ---------- Accounts and cloud ----------

/** Steam and Discord sign-in were dropped when the backend moved to Firebase (Phase 4). */
export type SignInMethod = 'google';
export type AccountProvider = SignInMethod | 'email';
export type ProfileVisibility = 'public' | 'friends' | 'private';

/** The synced profile (Firestore `users/{uid}`). */
export interface Profile {
  id: string;
  username: string;
  displayName: string;
  bio: string;
  avatarUrl: string | null;
  visibility: ProfileVisibility;
  /** Linked Steam account; set by a server once Steam linking exists (Phase 5). */
  steamId: string | null;
  xp: number;
  createdAt: string;
  updatedAt: string;
}

export interface ProfilePatch {
  username?: string;
  displayName?: string;
  bio?: string;
  visibility?: ProfileVisibility;
}

export interface AccountUser {
  id: string;
  email: string | null;
  emailVerified: boolean;
  /** Sign-in methods connected to this account. */
  providers: AccountProvider[];
}

/** A sign-in step waiting on the browser. */
export type AuthFlow = { kind: 'browser'; method: SignInMethod; linking: boolean };

export interface AuthState {
  /** False when this build has no Firebase project configured. */
  configured: boolean;
  status: 'loading' | 'signed-out' | 'signed-in';
  user: AccountUser | null;
  profile: Profile | null;
  flow: AuthFlow | null;
  message: { kind: 'error' | 'info'; text: string } | null;
}

export type ActionResult = { ok: true } | { ok: false; error: string };

// ---------- Library and detection ----------

/** anker = installed by the Anker Games launcher; emulator = only found through local emulator achievement files. */
export type GameSource = 'module' | 'steam' | 'manual' | 'anker' | 'emulator' | 'epic' | 'xbox' | ExtraStoreId | EmulatorId;

/** The smaller stores in the Games tab's More section (Phase L2), found from their own files. */
export type ExtraStoreId = 'gog' | 'ea' | 'ubisoft' | 'battlenet' | 'riot' | 'rockstar' | 'amazon' | 'itch';

/** Console emulators: pick game folders once, each game file becomes a card (Phase L2). */
export type EmulatorId = 'rpcs3' | 'ryujinx' | 'mgba';

/** One entry of the More section: a smaller store, an emulator, Anker or games added by hand. */
export interface MoreSource {
  id: GameSource;
  name: string;
  kind: 'launcher' | 'store' | 'emulator' | 'other';
  found: boolean;
  /** Where its program or data was found. */
  path?: string;
  /** Games found in it. */
  count: number;
  note?: string;
  /** Emulators: the game folders it looks in. */
  folders?: string[];
}

export type EmulatorOp =
  | { emu: EmulatorId; op: 'pickExe' }
  | { emu: EmulatorId; op: 'resetExe' }
  | { emu: EmulatorId; op: 'addFolder' }
  | { emu: EmulatorId; op: 'removeFolder'; folder: string };

/** A free game on the Epic store (this week's, or next week's when upcoming). */
export interface EpicFreeGame {
  title: string;
  image?: string;
  /** Store page on the web. */
  url: string;
  /** Same page in the Epic launcher. */
  launcherUrl: string;
  /** Epoch ms the offer starts and ends. */
  start: number;
  end: number;
  upcoming: boolean;
}

/** The stores the Games tab finds on its own (Phase L1). */
export type StoreId = 'steam' | 'epic' | 'xbox';

/** One store's copy of a game. A game owned on two stores is one card with two copies. */
export interface StoreCopy {
  source: GameSource;
  /** That copy's own key (e.g. "epic:Fortnite"). */
  key: string;
  installed: boolean;
}

export interface GameActionResult {
  ok: boolean;
  error?: string;
}

export type CollectionOp =
  | { op: 'create'; name: string; addKey?: string }
  | { op: 'rename'; id: string; name: string }
  | { op: 'delete'; id: string }
  | { op: 'set'; id: string; key: string; inIt: boolean };

export interface StoreStatus {
  id: StoreId;
  name: string;
  found: boolean;
  /** Where it was found (or the folder the user picked). */
  path?: string;
  /** The user picked the folder. */
  custom: boolean;
  /** Games found in it (not counting tools). */
  count: number;
  /** Short plain note, e.g. "Owned list: your Steam profile is private". */
  note?: string;
  /** The user can pick this store's folder. */
  canPick: boolean;
}

export interface GameCollection {
  id: string;
  name: string;
  keys: string[];
}

export interface LibraryGame {
  /** "steam:<appid>", "manual:<id>", "module:<id>" (a supported game not found in Steam), "anker:<id>" or "emu:<appid>". */
  key: string;
  name: string;
  source: GameSource;
  steamAppId?: number;
  /** Install folder (Steam) or the folder of the chosen exe (manual). */
  installDir?: string;
  /** Full exe path for games added by hand. */
  exePath?: string;
  /** Executable names that identify the game (case-insensitive). */
  exeNames: string[];
  /** Dedicated module id, when ShotCaller has one for this game. */
  moduleId?: string;
  pinned?: boolean;
  installed: boolean;
  /** Steam app whose achievement list this game uses (its own app, a linked one, or Anker's). */
  achievementAppId?: number;
  /** Cover art from another launcher (Anker poster). */
  poster?: string;
  /** Every store this game is in; Play uses the first installed one unless you pick another. */
  copies?: StoreCopy[];
  /** Other copies' install folders (for detecting it running). */
  extraDirs?: string[];
  /** Store art (Epic, Xbox, SteamGridDB); Steam games use Steam's own CDN art. */
  cover?: string;
  banner?: string;
  /** Small square logo (Xbox games), shown on the title card. */
  icon?: string;
  sizeBytes?: number;
  /** Minutes played: the store's number, else ShotCaller's own tracking. */
  playMinutes?: number;
  /** Epoch ms of the last play (store or ShotCaller). */
  lastPlayed?: number;
  /** Epoch ms when ShotCaller first found it (0 = it was there before the Games tab). */
  addedAt?: number;
  /** Software, not a game (Tools section). */
  isTool?: boolean;
  hidden?: boolean;
  genres?: string[];
  updateAvailable?: boolean;
  /** Owned on Steam (public profile) but never installed or played here. */
  owned?: boolean;
  /** Extra launch options (Steam and games started from their exe). */
  launchOptions?: string;
  /** Emulator games: the game file the emulator opens. */
  romPath?: string;
}

export interface SteamImportInfo {
  found: boolean;
  steamPath?: string;
  libraryFolders: string[];
  importedAt?: string;
  error?: string;
}

export interface Library {
  games: LibraryGame[];
  steam: SteamImportInfo;
  stores: StoreStatus[];
  /** The More section's sources (Phase L2). */
  more: MoreSource[];
  collections: GameCollection[];
  /** Last full scan (ISO), absent before the first one finishes. */
  scannedAt?: string;
  /** Games found by the latest scan that weren't there before ("Added [game]" toast). */
  justAdded?: { at: number; keys: string[] };
}

export interface RunningGame {
  key: string;
  name: string;
  moduleId?: string;
  steamAppId?: number;
  /** Epoch ms when ShotCaller first saw it running. */
  since: number;
  /** How it was detected. */
  via: 'steam' | 'process' | 'folder';
}

export interface DetectionState {
  running: RunningGame[];
  watcher: 'starting' | 'ok' | 'error';
  error?: string;
}

// ---------- Achievements ----------

export type RarityTier = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

export const RARITY_TIERS: RarityTier[] = ['common', 'uncommon', 'rare', 'epic', 'legendary'];

/** Tier by global unlock percentage; unknown rarity counts as common. */
export function rarityTier(percent: number | null | undefined): RarityTier {
  if (percent === null || percent === undefined) return 'common';
  if (percent <= 2) return 'legendary';
  if (percent <= 10) return 'epic';
  if (percent <= 25) return 'rare';
  if (percent <= 50) return 'uncommon';
  return 'common';
}

/** steam = Steam's own stats cache; emulator = a local emulator file; manual = ticked in ShotCaller; shotcaller = ShotCaller's own (earned from what it tracks). */
export type UnlockVia = 'steam' | 'emulator' | 'manual' | 'shotcaller';

export interface Achievement {
  /** Steam API name, or "custom:<id>" for the user's own. */
  id: string;
  name: string;
  description: string;
  hidden: boolean;
  icon: string | null;
  iconGray: string | null;
  /** Global unlock percentage, null when unknown. */
  rarity: number | null;
  unlocked: boolean;
  /** Epoch ms; null when locked or the time is unknown. */
  unlockedAt: number | null;
  via: UnlockVia | null;
  progress?: { current: number; max: number };
  custom?: boolean;
  /** ShotCaller's own achievements have a set tier instead of a global unlock percentage. */
  tier?: RarityTier;
}

/** steam-local = Steam's cache on this PC; steam-public = Steam's public page; custom = only the user's own. */
export type AchievementListSource = 'steam-local' | 'steam-public' | 'custom' | 'shotcaller' | 'none';

/** How unlocks are found: steam = Steam's stats cache; emulator = local emulator files (+ ticks); manual = ticks only. */
export type AchievementTracking = 'steam' | 'emulator' | 'manual';

export interface Session {
  /** Epoch ms. */
  start: number;
  end: number;
}

export interface GameAchievements {
  key: string;
  name: string;
  appId: number | null;
  listSource: AchievementListSource;
  tracking: AchievementTracking;
  achievements: Achievement[];
  total: number;
  unlocked: number;
  /** Minutes, from Steam's local playtime or ShotCaller's own sessions. */
  playtimeMinutes: number | null;
  lastPlayed: number | null;
  sessions: Session[];
  /** Set when the list couldn't be loaded (e.g. offline). */
  error?: string;
}

export interface GameSummary {
  key: string;
  total: number;
  unlocked: number;
  lastUnlockAt: number | null;
  playtimeMinutes: number | null;
}

export interface UnlockEvent {
  /** Stable id: "<gameKey>|<achievementId>" (syncs to users/{uid}/unlocks later). */
  id: string;
  gameKey: string;
  gameName: string;
  appId: number | null;
  achievementId: string;
  name: string;
  description: string;
  icon: string | null;
  rarity: number | null;
  /** Epoch ms, 0 when unknown. */
  unlockedAt: number;
  via: UnlockVia;
  /** Set tier for ShotCaller's own achievements (no global rarity). */
  tier?: RarityTier;
}

export interface HubState {
  ready: boolean;
  steamUser: { steamId: string; persona: string } | null;
  /** Game key -> completion summary, for games with an achievement list. */
  summaries: Record<string, GameSummary>;
  /** Bumped whenever any game's achievements change; the renderer refetches open views. */
  revision: number;
}

export interface SteamAppMatch {
  appId: number;
  name: string;
  image: string | null;
}

/** What the popup window shows. */
export interface PopupPayload {
  event: UnlockEvent;
  tier: RarityTier;
  sound: boolean;
  volume: number;
  corner: PopupCorner;
  test?: boolean;
}

// ---------- Overlay and hotkeys ----------

export interface OverlayState {
  visible: boolean;
  /** True while Alt is held (corner modes) or always in second-monitor mode. */
  interactive: boolean;
  mode: OverlayMode;
  idleOpacity: number;
  /** The game the overlay is showing; null in preview with nothing running. */
  game: RunningGame | null;
  preview: boolean;
  /** Whether the global Alt-key hook loaded. If not, the popup hotkey toggles interaction instead. */
  altHook: boolean;
}

export interface OverlayActionEvent {
  action: HotkeyAction;
  at: number;
}

export type HotkeyStatus = Record<HotkeyAction, 'active' | 'inactive' | 'failed' | 'unbound'>;

export interface DisplayInfo {
  id: number;
  label: string;
  primary: boolean;
  width: number;
  height: number;
}

// ---------- Updates and app ----------

export type UpdateState =
  | { status: 'idle' }
  | { status: 'checking' }
  | { status: 'dev' }
  | { status: 'up-to-date'; version: string }
  | { status: 'available'; version: string }
  | { status: 'downloading'; version: string; percent: number }
  | { status: 'downloaded'; version: string }
  | { status: 'error'; message: string };

export interface PatchNote {
  version: string;
  name: string;
  date: string;
  body: string;
  prerelease: boolean;
}

export interface AppInfo {
  version: string;
  packaged: boolean;
  platform: string;
}

type Unsubscribe = () => void;

export interface ShotCallerApi extends ModulesApi {
  getAppInfo(): Promise<AppInfo>;

  getSettings(): Promise<Settings>;
  updateSettings(patch: SettingsPatch): Promise<Settings>;
  onSettings(callback: (settings: Settings) => void): Unsubscribe;

  getUpdateState(): Promise<UpdateState>;
  checkForUpdates(): Promise<void>;
  downloadUpdate(): Promise<void>;
  installUpdate(): Promise<void>;
  getPatchNotes(): Promise<{ ok: true; notes: PatchNote[] } | { ok: false; error: string }>;
  onUpdateState(callback: (state: UpdateState) => void): Unsubscribe;

  getLibrary(): Promise<Library>;
  importSteam(): Promise<Library>;
  /** Opens a file picker for an executable; resolves to the added game or null if cancelled. */
  addGameManually(): Promise<LibraryGame | null>;
  /** Adds a dropped exe, shortcut (.lnk / .url) or game file; resolves to the game or an error. */
  addGameFromPath(filePath: string): Promise<{ game?: LibraryGame; error?: string }>;
  /** Full path of a file dropped on the window. */
  pathForFile(file: File): string;
  emulator(op: EmulatorOp): Promise<Library>;
  getEpicFreeGames(): Promise<EpicFreeGame[]>;
  setGamePinned(key: string, pinned: boolean): Promise<Library>;
  removeGame(key: string): Promise<Library>;
  setGameHidden(key: string, hidden: boolean): Promise<Library>;
  /** null puts Steam's genres back. */
  setGameGenres(key: string, genres: string[] | null): Promise<Library>;
  /** true = Tools, false = games, null = automatic. */
  setGameTool(key: string, tool: boolean | null): Promise<Library>;
  setLaunchOptions(key: string, options: string): Promise<Library>;
  collection(op: CollectionOp): Promise<Library>;
  /** Pick a store's folder, or reset it to finding it on its own. */
  setStorePath(store: StoreId, reset: boolean): Promise<Library>;
  /** Play through the game's store (or the copy picked with `source`); ShotCaller then goes to the tray. */
  playGame(key: string, source?: GameSource): Promise<GameActionResult>;
  installGame(key: string): Promise<GameActionResult>;
  uninstallGame(key: string): Promise<GameActionResult>;
  openGameFolder(key: string): Promise<GameActionResult>;
  openGameInStore(key: string): Promise<GameActionResult>;
  createGameShortcut(key: string): Promise<GameActionResult>;
  getSteamGridKeySet(): Promise<boolean>;
  setSteamGridKey(key: string | null): Promise<GameActionResult>;
  /** The tray's recent-games menu asking the window to open a game page. */
  onQuickOpen(callback: (key: string) => void): Unsubscribe;
  onLibrary(callback: (library: Library) => void): Unsubscribe;

  getDetection(): Promise<DetectionState>;
  onDetection(callback: (state: DetectionState) => void): Unsubscribe;

  getOverlayState(): Promise<OverlayState>;
  onOverlayState(callback: (state: OverlayState) => void): Unsubscribe;
  onOverlayAction(callback: (event: OverlayActionEvent) => void): Unsubscribe;
  /** Show or hide the overlay without a game running, to try it out. */
  setOverlayPreview(on: boolean): Promise<void>;
  /** Run a hotkey action as if it had been pressed. */
  triggerAction(action: HotkeyAction): Promise<void>;
  /** Overlay window only: tells the main process how big the panel is, so the window fits it. */
  reportOverlaySize(width: number, height: number): void;

  getHotkeyStatus(): Promise<HotkeyStatus>;
  onHotkeyStatus(callback: (status: HotkeyStatus) => void): Unsubscribe;
  /** While true, global hotkeys are released so a new combination can be recorded. */
  setHotkeyCapture(capturing: boolean): Promise<void>;

  getDisplays(): Promise<DisplayInfo[]>;

  getHub(): Promise<HubState>;
  onHub(callback: (state: HubState) => void): Unsubscribe;
  getGameAchievements(key: string): Promise<GameAchievements | null>;
  getTimeline(limit: number): Promise<UnlockEvent[]>;
  /** Tick or untick an achievement by hand (non-Steam tracking only). */
  setManualUnlock(key: string, achievementId: string, unlocked: boolean): Promise<ActionResult>;
  searchSteamApps(term: string): Promise<SteamAppMatch[]>;
  /** Use a Steam game's achievement list for a non-Steam game; null removes the link. */
  linkSteamApp(key: string, appId: number | null): Promise<ActionResult>;
  addCustomAchievement(key: string, name: string, description: string): Promise<ActionResult>;
  removeCustomAchievement(key: string, achievementId: string): Promise<ActionResult>;
  testPopup(tier: RarityTier): Promise<void>;

  /** Skillshot City helper. State is pushed on every change (onSkillshot); get is for the first render. */
  getSkillshot(): Promise<SkillshotLiveState>;
  onSkillshot(callback: (state: SkillshotLiveState) => void): Unsubscribe;
  getSkillshotData(): Promise<SkillshotData | null>;
  getSkillshotMatches(): Promise<MatchRecord[]>;
  /** What the screen reader is doing and what it has read. Pushed on change and every few seconds while it runs. */
  getScreenStatus(): Promise<ScreenReadStatus>;
  onScreenStatus(callback: (status: ScreenReadStatus) => void): Unsubscribe;
  /** The latest picture the screen reader looked at, or null when it isn't running. */
  getScreenPreview(): Promise<ScreenPreview | null>;
  getMcpInfo(): Promise<McpInfo>;
  /** Adds ShotCaller to that AI app's MCP settings (runs its own add command, or edits its config file). */
  connectAiClient(client: AiClient): Promise<{ ok: boolean; message: string }>;
  /** Ask AI chat (Phase D2). State is pushed on every change. */
  getAiChat(): Promise<AiChatState>;
  onAiChat(callback: (state: AiChatState) => void): Unsubscribe;
  /** page: where the player is in ShotCaller ("Dead by Daylight", "Home"...), given to the AI as context. */
  sendAiChat(text: string, page?: string): Promise<void>;
  stopAiChat(): Promise<void>;
  resetAiChat(): Promise<void>;
  /** Which AI command-line tools are on this PC (and signed in, if known). */
  checkAiClis(): Promise<AiCliInfo[]>;
  /** Opens a terminal running that AI so the user can sign in. */
  signInAi(provider: AiProvider): Promise<void>;
  showAiChatWindow(): Promise<void>;
  /** Your owned skills with rarity and the build you equip on each class, read from the game's files. Pushed on change. */
  getSkillCollection(): Promise<SkillCollection>;
  onSkillCollection(callback: (collection: SkillCollection) => void): Unsubscribe;
  /** Sets the offered skills (manual grid, screen reader). Empty clears the offer. */
  setSkillshotOffer(skillIds: string[]): Promise<void>;
  /** Picks offer #index (0 or 1) or a skill id. */
  pickSkillshot(which: number | string): Promise<void>;
  setSkillshotGoal(skillIds: string[], locked: boolean): Promise<void>;
  setSkillshotClass(classId: string | null): Promise<void>;

  /** Fortnite companion. Live state is pushed on every change. */
  getFortnite(): Promise<FnLiveState>;
  onFortnite(callback: (state: FnLiveState) => void): Unsubscribe;
  getFortniteMatches(): Promise<FnMatchRecord[]>;
  getFortniteScreen(): Promise<FnScreenStatus>;
  onFortniteScreen(callback: (status: FnScreenStatus) => void): Unsubscribe;
  getFortniteScreenPreview(): Promise<FnScreenPreview | null>;
  /** Opens the folder of saved screenshots in Explorer. */
  openFortniteShots(): Promise<void>;
  getFortniteMap(): Promise<FnMapState>;
  onFortniteMap(callback: (state: FnMapState) => void): Unsubscribe;
  /** The season map with place names as a data URL, or null until it's downloaded. */
  getFortniteMapImage(): Promise<string | null>;
  getFortniteRoute(matchId: string): Promise<FnRoute | null>;
  /** Your planned route on the season map (empty clears it). */
  setFortnitePlan(plan: FnStop[]): Promise<void>;
  /** Where you've opened chests in past matches on this season's map, busiest first. */
  getFortniteChestSpots(): Promise<FnChestSpot[]>;
  /** A loot route built from your best drop and busiest chest spots (empty when there's no history yet). */
  suggestFortniteRoute(): Promise<FnStop[]>;
  getFortniteSavedRoutes(): Promise<FnSavedRoute[]>;
  /** Saves a named route (same name = replaced); returns the updated list. */
  saveFortniteRoute(name: string, stops: FnStop[]): Promise<FnSavedRoute[]>;
  deleteFortniteSavedRoute(id: string): Promise<FnSavedRoute[]>;
  /** Landing/death spots of matches on the current season map. */
  getFortniteDrops(): Promise<FnDrop[]>;
  /** Squad link: share map dots with a friend by join code. */
  getFortniteSquad(): Promise<FnSquadState>;
  onFortniteSquad(callback: (state: FnSquadState) => void): Unsubscribe;
  /** Your hotbar, health and shield as read from the screen (Phase F4). */
  getFortniteInventory(): Promise<FnInventory>;
  onFortniteInventory(callback: (inv: FnInventory) => void): Unsubscribe;
  startFortniteSquad(): Promise<FnSquadState>;
  joinFortniteSquad(code: string): Promise<FnSquadState>;
  leaveFortniteSquad(): Promise<FnSquadState>;
  getFortniteDisplays(): Promise<FnDisplay[]>;
  /** Dead by Daylight (Phase D1): settings, builds, Steam play dates, DbD's own settings file. */
  getDbd(): Promise<DbdState>;
  onDbd(callback: (state: DbdState) => void): Unsubscribe;
  /** The game data from the DbD wiki (null until the first download). */
  getDbdData(): Promise<DbdData | null>;
  onDbdData(callback: (fetchedAt: number) => void): Unsubscribe;
  updateDbd(patch: DbdSettingsPatch): Promise<DbdState>;
  saveDbdBuild(build: unknown): Promise<DbdState>;
  deleteDbdBuild(id: string): Promise<DbdState>;
  refreshDbd(): Promise<void>;
  getDbdNews(force?: boolean): Promise<DbdPatchNote[]>;
  getDbdPopular(): Promise<DbdPopularList>;
  /** ARC Raiders: what the screen reader sees. */
  getArcLive(): Promise<ArcLiveState>;
  onArcLive(callback: (state: ArcLiveState) => void): Unsubscribe;
  openArcShots(): Promise<void>;
  /** Opens the ARC Raiders page for the second monitor, even without the game or a second screen. */
  showArcMonitor(): Promise<void>;
  /** Which condition is on which map, for the region in the settings. */
  getArcConditions(): Promise<ArcConditions | null>;
  /** Opens the second-monitor map window now. */
  showFortniteMonitor(): Promise<void>;
  getFortniteStats(): Promise<FnStatsState>;
  onFortniteStats(callback: (state: FnStatsState) => void): Unsubscribe;
  refreshFortniteStats(force: boolean): Promise<FnStatsState>;
  /** Saves the fortnite-api.com key (empty removes it). The key never comes back to the renderer. */
  setFortniteApiKey(key: string): Promise<{ ok: true } | { ok: false; error: string }>;
  getFortniteShop(): Promise<FnShopState>;
  onFortniteShop(callback: (state: FnShopState) => void): Unsubscribe;
  searchFortniteCosmetics(query: string): Promise<FnShopItem[]>;
  /** Opens a Steam or web-search link in the browser (allow-listed hosts only). */
  openExternal(url: string): Promise<void>;
  /** Popup window only. */
  onPopup(callback: (payload: PopupPayload) => void): Unsubscribe;
  popupDone(): void;

  getAuthState(): Promise<AuthState>;
  onAuthState(callback: (state: AuthState) => void): Unsubscribe;
  /** Opens the provider's sign-in page in the browser; resolves once signed in, cancelled or failed. */
  signIn(method: SignInMethod): Promise<ActionResult>;
  signInWithEmail(email: string, password: string): Promise<ActionResult>;
  signUpWithEmail(email: string, password: string, displayName: string): Promise<ActionResult>;
  sendPasswordReset(email: string): Promise<ActionResult>;
  resendVerification(): Promise<ActionResult>;

  cancelAuthFlow(): Promise<void>;
  dismissAuthMessage(): Promise<void>;
  signOut(): Promise<void>;
  /** Connects another sign-in method to the signed-in account. */
  linkAccount(method: SignInMethod): Promise<ActionResult>;
  unlinkAccount(method: SignInMethod): Promise<ActionResult>;
  updateProfile(patch: ProfilePatch): Promise<ActionResult>;
  refreshProfile(): Promise<void>;
  /** Renderer errors, forwarded to the opt-in crash reporter. */
  reportError(message: string, stack?: string): void;
  /** The hidden Fortnite audio window only: a piece of 16 kHz mono sound, and why listening failed. */
  sendFortniteAudio(pcm: ArrayBuffer): void;
  reportFortniteAudioError(message: string): void;

  enterApp(): Promise<void>;
  openMainWindow(): Promise<void>;
  windowControl(action: 'minimize' | 'maximize' | 'close'): Promise<void>;
}

declare global {
  interface Window {
    shotcaller: ShotCallerApi;
  }
}
