import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_HOTKEYS,
  HOTKEY_ACTIONS,
  type GameLaunchAction,
  type LibraryView,
  type PopupCorner,
  type OverlayMode,
  type Settings,
  type SettingsPatch,
} from '../shared/types';
import { DEFAULT_FORTNITE_SETTINGS } from '../shared/fortnite';
import { ARC_REGIONS, type ArcRegion } from '../shared/arcConditions';
import { ARC_BENCHES, ARC_LEAVE, ARC_RISKS } from '../shared/arcRaid';
import { ARC_CARD_PARTS, ARC_COMPARE, ARC_CORNERS, ARC_GUN_TYPES, ARC_TOP_LINES, DEFAULT_ARC_SETTINGS } from '../shared/arcRaiders';
import type { AiProvider } from '../shared/ai';

const DEFAULTS: Settings = {
  channel: 'stable',
  popups: { enabled: true, sound: true, volume: 0.6, corner: 'bottom-right' },
  libraryView: 'grid',
  privacy: { crashReports: false },
  overlay: { mode: 'always', idleOpacity: 0.7, position: null, monitorDisplayId: null, allGames: false },
  hotkeys: { ...DEFAULT_HOTKEYS },
  hotkeysOnlyInGame: true,
  startup: { launchAtLogin: true, onGameLaunch: 'overlay', closeToTray: true },
  skillshot: { offerSound: true, memoryReader: false, screenReader: true, cardScale: 1 },
  fortnite: { ...DEFAULT_FORTNITE_SETTINGS, card: { ...DEFAULT_FORTNITE_SETTINGS.card }, mapLayer: { ...DEFAULT_FORTNITE_SETTINGS.mapLayer } },
  arc: { ...DEFAULT_ARC_SETTINGS },
  mcp: { enabled: false, allowActions: false, chat: false, provider: 'claude', chatMonitor: false, modules: false, modulesSafeMode: false },
};

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  const v = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.round(Math.min(max, Math.max(min, v)) * 100) / 100;
}

let cache: Settings | null = null;
const listeners = new Set<(next: Settings, prev: Settings) => void>();

function settingsFile(): string {
  return path.join(app.getPath('userData'), 'settings.json');
}

// ---------- Validation ----------

const MODIFIERS = new Set(['Alt', 'Shift', 'Ctrl', 'Control', 'CommandOrControl', 'CmdOrCtrl', 'Super', 'Meta', 'AltGr']);
const NAMED_KEYS = new Set([
  'Space', 'Tab', 'Backspace', 'Delete', 'Insert', 'Return', 'Enter', 'Up', 'Down', 'Left', 'Right',
  'Home', 'End', 'PageUp', 'PageDown', 'Escape', 'Plus', 'numadd', 'numsub', 'nummult', 'numdiv', 'numdec',
  '`', '-', '=', '[', ']', '\\', ';', "'", ',', '.', '/',
]);

function isFunctionKey(key: string): boolean {
  return /^F([1-9]|1\d|2[0-4])$/.test(key);
}

/** Accepts "Mod+...+Key" with at least one modifier (function keys may stand alone). */
export function isValidAccelerator(value: string): boolean {
  const parts = value.split('+');
  if (parts.length === 0 || parts.length > 4) return false;
  const key = parts[parts.length - 1];
  const mods = parts.slice(0, -1);
  if (!mods.every((m) => MODIFIERS.has(m))) return false;
  if (new Set(mods).size !== mods.length) return false;
  const keyOk = /^[A-Z0-9]$/.test(key) || /^num[0-9]$/.test(key) || isFunctionKey(key) || NAMED_KEYS.has(key);
  if (!keyOk) return false;
  return mods.length > 0 || isFunctionKey(key);
}

/** The known values in a list, in their usual order. An empty list is a choice; anything else falls back. */
function someOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T[]): T[] {
  return Array.isArray(value) ? allowed.filter((a) => value.includes(a)) : fallback;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function finite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

type Raw = Record<string, unknown>;

function obj(value: unknown): Raw {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Raw) : {};
}

function sanitize(input: unknown): Settings {
  const raw = obj(input);
  const overlay = obj(raw.overlay);
  const startup = obj(raw.startup);
  const privacy = obj(raw.privacy);
  const skillshot = obj(raw.skillshot);
  const fortnite = obj(raw.fortnite);
  const fnCard = obj(fortnite.card);
  const FN = DEFAULTS.fortnite;
  const arc = obj(raw.arc);
  const mcp = obj(raw.mcp);
  const hotkeysRaw = obj(raw.hotkeys);
  const popups = obj(raw.popups);
  const volume = finite(popups.volume) ? popups.volume : DEFAULTS.popups.volume;
  const pos = obj(overlay.position);

  const hotkeys = { ...DEFAULT_HOTKEYS };
  for (const action of HOTKEY_ACTIONS) {
    const v = hotkeysRaw[action];
    if (v === '') hotkeys[action] = '';
    else if (typeof v === 'string' && isValidAccelerator(v)) hotkeys[action] = v;
  }
  // The same combination can't drive two actions: later duplicates are unbound.
  const seen = new Set<string>();
  for (const action of HOTKEY_ACTIONS) {
    const key = hotkeys[action].toLowerCase();
    if (!key) continue;
    if (seen.has(key)) hotkeys[action] = '';
    else seen.add(key);
  }

  const opacity = finite(overlay.idleOpacity) ? overlay.idleOpacity : DEFAULTS.overlay.idleOpacity;

  return {
    channel: raw.channel === 'beta' ? 'beta' : 'stable',
    popups: {
      enabled: bool(popups.enabled, DEFAULTS.popups.enabled),
      sound: bool(popups.sound, DEFAULTS.popups.sound),
      volume: Math.round(Math.min(1, Math.max(0, volume)) * 100) / 100,
      corner: oneOf<PopupCorner>(popups.corner, ['bottom-right', 'top-right', 'bottom-left', 'top-left'], DEFAULTS.popups.corner),
    },
    libraryView: oneOf<LibraryView>(raw.libraryView, ['grid', 'list'], DEFAULTS.libraryView),
    privacy: { crashReports: bool(privacy.crashReports, DEFAULTS.privacy.crashReports) },
    overlay: {
      mode: oneOf<OverlayMode>(overlay.mode, ['always', 'popup', 'monitor'], DEFAULTS.overlay.mode),
      idleOpacity: Math.round(Math.min(1, Math.max(0.3, opacity)) * 100) / 100,
      position: finite(pos.x) && finite(pos.y) ? { x: Math.round(pos.x), y: Math.round(pos.y) } : null,
      monitorDisplayId: finite(overlay.monitorDisplayId) ? overlay.monitorDisplayId : null,
      allGames: bool(overlay.allGames, DEFAULTS.overlay.allGames),
    },
    hotkeys,
    hotkeysOnlyInGame: bool(raw.hotkeysOnlyInGame, DEFAULTS.hotkeysOnlyInGame),
    mcp: {
      enabled: bool(mcp.enabled, DEFAULTS.mcp.enabled),
      allowActions: bool(mcp.allowActions, DEFAULTS.mcp.allowActions),
      chat: bool(mcp.chat, DEFAULTS.mcp.chat),
      provider: oneOf<AiProvider>(mcp.provider, ['claude', 'antigravity'], DEFAULTS.mcp.provider),
      chatMonitor: bool(mcp.chatMonitor, DEFAULTS.mcp.chatMonitor),
      modules: bool(mcp.modules, DEFAULTS.mcp.modules),
      modulesSafeMode: bool(mcp.modulesSafeMode, DEFAULTS.mcp.modulesSafeMode),
    },
    arc: {
      look: oneOf(arc.look, ['sunset', 'plain'], DEFAULTS.arc.look),
      typeColors: Object.fromEntries(
        ARC_GUN_TYPES.flatMap((t) => {
          const color = obj(arc.typeColors)[t];
          return typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) ? [[t, color]] : [];
        }),
      ),
      big: oneOf(arc.big, ['name', 'type'], DEFAULTS.arc.big),
      cardSize: oneOf(arc.cardSize, ['small', 'full'], DEFAULTS.arc.cardSize),
      corner: oneOf(arc.corner, [...ARC_CORNERS], DEFAULTS.arc.corner),
      top: someOf(arc.top, ARC_TOP_LINES, DEFAULTS.arc.top),
      parts: someOf(arc.parts, ARC_CARD_PARTS, DEFAULTS.arc.parts),
      compare: someOf(arc.compare, ARC_COMPARE, DEFAULTS.arc.compare),
      myGun: typeof arc.myGun === 'string' ? arc.myGun.slice(0, 80) : null,
      region: typeof arc.region === 'string' && Object.hasOwn(ARC_REGIONS, arc.region) ? (arc.region as ArcRegion) : null,
      map: typeof arc.map === 'string' ? arc.map.slice(0, 80) : null,
      trip: oneOf(arc.trip, ['loot', 'fight'], DEFAULTS.arc.trip),
      squad: bool(arc.squad, DEFAULTS.arc.squad),
      monitor: {
        on: bool(obj(arc.monitor).on, DEFAULTS.arc.monitor.on),
        displayId: finite(obj(arc.monitor).displayId) ? (obj(arc.monitor).displayId as number) : null,
      },
      voice: bool(arc.voice, DEFAULTS.arc.voice),
      approaches: oneOf(arc.approaches, ['all', 'mine'], DEFAULTS.arc.approaches),
      risk: oneOf(arc.risk, ARC_RISKS, DEFAULTS.arc.risk),
      leaveAt: ARC_LEAVE.find((m) => m === arc.leaveAt) ?? DEFAULTS.arc.leaveAt,
      bagWorth: finite(arc.bagWorth) ? Math.min(9_999_999, Math.max(0, Math.round(arc.bagWorth))) : DEFAULTS.arc.bagWorth,
      raid:
        finite(obj(arc.raid).endsAt) && finite(obj(arc.raid).bag)
          ? { endsAt: obj(arc.raid).endsAt as number, bag: Math.max(0, obj(arc.raid).bag as number) }
          : null,
      buildFirst: oneOf(arc.buildFirst, ARC_BENCHES, DEFAULTS.arc.buildFirst),
      built: Object.fromEntries(
        ARC_BENCHES.flatMap((b) => {
          const level = obj(arc.built)[b];
          return finite(level) && level >= 1 ? [[b, Math.min(5, Math.round(level))]] : [];
        }),
      ),
      explainTerms: bool(arc.explainTerms, DEFAULTS.arc.explainTerms),
      escapes: finite(arc.escapes) ? Math.min(99_999, Math.max(0, Math.round(arc.escapes))) : 0,
      setupDone: bool(arc.setupDone, DEFAULTS.arc.setupDone),
      screenReader: bool(arc.screenReader, DEFAULTS.arc.screenReader),
      recorder: bool(arc.recorder, DEFAULTS.arc.recorder),
      level: finite(arc.level) && arc.level >= 1 ? Math.min(999, Math.round(arc.level)) : null,
    },
    startup: {
      launchAtLogin: bool(startup.launchAtLogin, DEFAULTS.startup.launchAtLogin),
      onGameLaunch: oneOf<GameLaunchAction>(startup.onGameLaunch, ['overlay', 'window', 'nothing'], DEFAULTS.startup.onGameLaunch),
      closeToTray: bool(startup.closeToTray, DEFAULTS.startup.closeToTray),
    },
    skillshot: {
      offerSound: bool(skillshot.offerSound, DEFAULTS.skillshot.offerSound),
      memoryReader: bool(skillshot.memoryReader, DEFAULTS.skillshot.memoryReader),
      screenReader: bool(skillshot.screenReader, DEFAULTS.skillshot.screenReader),
      cardScale: clamp(skillshot.cardScale, 0.8, 1.5, DEFAULTS.skillshot.cardScale),
    },
    fortnite: {
      screenReader: bool(fortnite.screenReader, FN.screenReader),
      recorder: bool(fortnite.recorder, FN.recorder),
      cardOpacity: clamp(fortnite.cardOpacity, 0.3, 1, FN.cardOpacity),
      cardScale: clamp(fortnite.cardScale, 0.8, 1.5, FN.cardScale),
      card: {
        match: bool(fnCard.match, FN.card.match),
        session: bool(fnCard.session, FN.card.session),
        today: bool(fnCard.today, FN.card.today),
        allTime: bool(fnCard.allTime, FN.card.allTime),
        stats: bool(fnCard.stats, FN.card.stats),
        recap: bool(fnCard.recap, FN.card.recap),
        gps: bool(fnCard.gps, FN.card.gps),
        squad: bool(fnCard.squad, FN.card.squad),
        hotbar: bool(fnCard.hotbar, FN.card.hotbar),
      },
      display: fortnite.display === 'overlay' || fortnite.display === 'monitor' || fortnite.display === 'both' ? fortnite.display : 'ask',
      liveMap: bool(fortnite.liveMap, FN.liveMap),
      mapLayer: Object.fromEntries((Object.keys(FN.mapLayer) as (keyof typeof FN.mapLayer)[]).map((k) => [k, bool(obj(fortnite.mapLayer)[k], FN.mapLayer[k])])) as unknown as typeof FN.mapLayer,
      resolution: typeof fortnite.resolution === 'string' && /^(auto|\d{3,4}x\d{3,4})$/.test(fortnite.resolution) ? fortnite.resolution : FN.resolution,
      stretched: bool(fortnite.stretched, FN.stretched),
      marker: fortnite.marker === 'dot' || fortnite.marker === 'arrow' || fortnite.marker === 'image' ? fortnite.marker : FN.marker,
      markerImage: typeof fortnite.markerImage === 'string' && fortnite.markerImage.startsWith('data:image/png;base64,') && fortnite.markerImage.length < 150_000 ? fortnite.markerImage : null,
      monitor: {
        on: bool(obj(fortnite.monitor).on, FN.monitor.on),
        displayId: finite(obj(fortnite.monitor).displayId) ? (obj(fortnite.monitor).displayId as number) : null,
      },
      epicName: typeof fortnite.epicName === 'string' ? fortnite.epicName.trim().slice(0, 40) : FN.epicName,
      chestGoal: clamp(fortnite.chestGoal, 0, 500, FN.chestGoal),
      wishlist: Array.isArray(fortnite.wishlist)
        ? (fortnite.wishlist as unknown[])
            .map((w) => obj(w))
            .filter((w) => typeof w.id === 'string' && typeof w.name === 'string')
            .slice(0, 100)
            .map((w) => ({ id: String(w.id).slice(0, 120), name: String(w.name).slice(0, 120) }))
        : [],
    },
  };
}

// ---------- Store ----------

export function getSettings(): Settings {
  if (cache) return cache;
  try {
    cache = sanitize(JSON.parse(fs.readFileSync(settingsFile(), 'utf8')));
  } catch {
    cache = sanitize({});
  }
  return cache;
}

export function updateSettings(patch: SettingsPatch): Settings {
  const prev = getSettings();
  const p = obj(patch) as SettingsPatch;
  // Deep-merge one level: each group is patched, not replaced.
  const merged = {
    ...prev,
    ...(p.channel !== undefined ? { channel: p.channel } : {}),
    ...(p.hotkeysOnlyInGame !== undefined ? { hotkeysOnlyInGame: p.hotkeysOnlyInGame } : {}),
    ...(p.libraryView !== undefined ? { libraryView: p.libraryView } : {}),
    popups: { ...prev.popups, ...obj(p.popups) },
    overlay: { ...prev.overlay, ...obj(p.overlay) },
    hotkeys: { ...prev.hotkeys, ...obj(p.hotkeys) },
    startup: { ...prev.startup, ...obj(p.startup) },
    privacy: { ...prev.privacy, ...obj(p.privacy) },
    skillshot: { ...prev.skillshot, ...obj(p.skillshot) },
    fortnite: {
      ...prev.fortnite,
      ...obj(p.fortnite),
      card: { ...prev.fortnite.card, ...obj(obj(p.fortnite).card) },
      monitor: { ...prev.fortnite.monitor, ...obj(obj(p.fortnite).monitor) },
      mapLayer: { ...prev.fortnite.mapLayer, ...obj(obj(p.fortnite).mapLayer) },
    },
    arc: { ...prev.arc, ...obj(p.arc) },
    mcp: { ...prev.mcp, ...obj(p.mcp) },
  };
  // Rebinding a combination another action already uses moves it: the old action is unbound.
  for (const [action, combo] of Object.entries(obj(p.hotkeys))) {
    if (typeof combo !== 'string' || !combo) continue;
    for (const other of HOTKEY_ACTIONS) {
      if (other !== action && merged.hotkeys[other]?.toLowerCase() === combo.toLowerCase()) merged.hotkeys[other] = '';
    }
  }
  cache = sanitize(merged);
  try {
    fs.mkdirSync(path.dirname(settingsFile()), { recursive: true });
    fs.writeFileSync(settingsFile(), JSON.stringify(cache, null, 2), 'utf8');
  } catch (err) {
    console.error('Could not save settings:', err);
  }
  for (const fn of listeners) fn(cache, prev);
  return cache;
}

/** Called after every settings change with the new and previous values. */
export function onSettingsChange(fn: (next: Settings, prev: Settings) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
