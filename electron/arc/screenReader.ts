import { app, nativeImage, screen, shell } from 'electron';
import { promises as fsp } from 'node:fs';
import path from 'node:path';
import { arcRaiders } from '../../games/arc-raiders';
import { arcContent } from '../../games/arc-raiders/content';
import { EMPTY_ARC_LIVE, findOnScreen, type ArcLiveState, type ArcReaderMode, type ArcScreenLine } from '../../shared/arcRaiders';
import { readText } from '../ocr';
import { captureScreen, foregroundGameArea, type WindowArea } from '../skillshot/screenCapture';

/**
 * Reads the names of things on ARC Raiders' screen (Windows' own text reader, offline) and finds them in the guide,
 * so the overlay can say "Assault rifle" for a gun with a model name. Only while the game is in front and the
 * player has switched it on. It takes an ordinary screenshot; it sends no input and never opens the game's memory,
 * files or logs.
 */

const POLL_MS = 1200;
/** Windows' reader is happiest around 1080p; bigger screens are brought down to it. */
const READ_HEIGHT = 1080;
const SHOT_EVERY_MS = 10_000;
const SHOT_CAP = 200;

let timer: NodeJS.Timeout | null = null;
let busy = false;
let recorderOn = false;
let lastShotAt = 0;
let state: ArcLiveState = { ...EMPTY_ARC_LIVE };
const listeners = new Set<(s: ArcLiveState) => void>();

const shotsDir = () => path.join(app.getPath('userData'), 'arc-raiders', 'shots');

export const getArcLive = (): ArcLiveState => state;
export function onArcLive(fn: (s: ArcLiveState) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function set(patch: Partial<ArcLiveState>): void {
  state = { ...state, ...patch };
  for (const fn of listeners) fn(state);
}
function setMode(mode: ArcReaderMode): void {
  if (state.mode !== mode) set({ mode });
}

function toImage(pixels: Uint8Array, area: WindowArea): Electron.NativeImage {
  // Screen copies have no meaningful alpha: make every pixel solid.
  const opaque = Buffer.from(pixels);
  for (let i = 3; i < opaque.length; i += 4) opaque[i] = 255;
  const img = nativeImage.createFromBitmap(opaque, { width: area.width, height: area.height });
  if (area.height <= READ_HEIGHT * 1.1) return img;
  return img.resize({ width: Math.round((area.width * READ_HEIGHT) / area.height), height: READ_HEIGHT, quality: 'good' });
}

async function saveShot(img: Electron.NativeImage): Promise<void> {
  if (!recorderOn || state.shots >= SHOT_CAP || Date.now() - lastShotAt < SHOT_EVERY_MS) return;
  lastShotAt = Date.now();
  await fsp.mkdir(shotsDir(), { recursive: true });
  await fsp.writeFile(path.join(shotsDir(), `shot-${lastShotAt}.jpg`), img.toJPEG(85));
  set({ shots: state.shots + 1 });
}

async function look(): Promise<void> {
  const area = foregroundGameArea(arcRaiders.exeNames);
  if (!area) return setMode('not-front');
  const pixels = captureScreen(area);
  if (!pixels) return setMode('no-text');
  const img = toImage(pixels, area);
  const { width, height } = img.getSize();
  const cursor = screen.dipToScreenPoint(screen.getCursorScreenPoint());
  const started = Date.now();
  const read = await readText(img.toPNG());
  if (!timer) return;
  if (!read) return setMode('no-text');
  const lines: ArcScreenLine[] = read.flatMap((l) => {
    if (!l.words.length) return [];
    const left = Math.min(...l.words.map((w) => w.x));
    const right = Math.max(...l.words.map((w) => w.x + w.width));
    const top = Math.min(...l.words.map((w) => w.y));
    const bottom = Math.max(...l.words.map((w) => w.y + w.height));
    return [{ text: l.text, x: (left + right) / 2, y: (top + bottom) / 2 }];
  });
  const k = height / area.height;
  const hit = findOnScreen(lines, arcContent.entries, [
    { x: (cursor.x - area.x) * k, y: (cursor.y - area.y) * k },
    { x: width / 2, y: height / 2 },
  ]);
  set({
    mode: 'watching',
    readMs: Date.now() - started,
    lines: lines.slice(0, 60).map((l) => l.text),
    ...(hit ? { seen: { id: hit.entry.id, tier: hit.tier, line: hit.line, at: Date.now() } } : {}),
  });
  await saveShot(img);
}

/** Runs while ARC Raiders is running and the reader is switched on. */
export function setArcReaderRunning(playing: boolean, on: boolean, recorder: boolean): void {
  recorderOn = recorder;
  const want = playing && on && process.platform === 'win32';
  if (want && !timer) {
    set({ seen: null, lines: [], readMs: null });
    void fsp
      .readdir(shotsDir())
      .then((names) => set({ shots: names.length }))
      .catch(() => undefined);
    timer = setInterval(() => {
      // One read at a time: a slow PC reads less often instead of falling behind.
      if (busy) return;
      busy = true;
      void look()
        .catch((err) => console.warn('[arc] screen read failed:', err))
        .finally(() => {
          busy = false;
        });
    }, POLL_MS);
  } else if (!want && timer) {
    clearInterval(timer);
    timer = null;
  }
  if (!want) setMode(on ? 'no-game' : 'off');
}

export async function openArcShots(): Promise<void> {
  await fsp.mkdir(shotsDir(), { recursive: true }).catch(() => undefined);
  await shell.openPath(shotsDir());
}
