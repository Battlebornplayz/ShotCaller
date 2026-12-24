import { BrowserWindow, nativeImage } from 'electron';
import path from 'node:path';
import iconPath from '../resources/icon.png?asset';

const PRELOAD = path.join(__dirname, '../preload/index.js');
const BG = '#0F1023';

export const APP_ICON = nativeImage.createFromPath(iconPath);

export const OVERLAY_DEFAULT_SIZE = { width: 300, height: 260 };

type WindowName = 'splash' | 'main' | 'overlay' | 'popup' | 'fnmonitor' | 'arcmonitor' | 'fnmaplayer' | 'fnaudio' | 'aichat' | 'modpreview' | 'modmonitor';

export const POPUP_SIZE = { width: 440, height: 150 };

/** The achievement unlock card: transparent, click-through, always on top, never focused. */
export function createPopupWindow(bounds: Electron.Rectangle): BrowserWindow {
  const win = new BrowserWindow({
    ...bounds,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    focusable: false,
    hasShadow: false,
    show: false,
    title: 'ShotCaller unlock',
    webPreferences: { ...webPreferences, autoplayPolicy: 'no-user-gesture-required', backgroundThrottling: false },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setIgnoreMouseEvents(true);
  keepOutOfScreenCopies(win);
  loadRenderer(win, 'popup');
  return win;
}

/**
 * Windows drawn over the game are left out of screen copies (SetWindowDisplayAffinity, Windows 10 2004+), so
 * ShotCaller's screen readers only ever see the game, never its own drawing on top (the map layer over Fortnite's
 * map made the map check fail every other look, so the layer blinked). Screenshots and screen recorders don't
 * show these windows either; Game Bar's game recording never did.
 */
function keepOutOfScreenCopies(win: BrowserWindow): void {
  if (process.platform === 'win32') win.setContentProtection(true);
}

function loadRenderer(win: BrowserWindow, windowName: WindowName, extra: Record<string, string> = {}): void {
  const query = { window: windowName, ...extra };
  const devUrl = process.env['ELECTRON_RENDERER_URL'];
  if (devUrl) {
    void win.loadURL(`${devUrl}?${new URLSearchParams(query).toString()}`);
  } else {
    void win.loadFile(path.join(__dirname, '../renderer/index.html'), { query });
  }
}

const webPreferences = { preload: PRELOAD, contextIsolation: true, sandbox: true };

export function createSplashWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 880,
    height: 540,
    resizable: false,
    frame: false,
    show: false,
    center: true,
    backgroundColor: BG,
    title: 'ShotCaller',
    icon: APP_ICON,
    webPreferences,
  });
  win.once('ready-to-show', () => win.show());
  loadRenderer(win, 'splash');
  return win;
}

export function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    frame: false,
    show: false,
    backgroundColor: BG,
    title: 'ShotCaller',
    icon: APP_ICON,
    webPreferences,
  });
  win.once('ready-to-show', () => win.show());
  loadRenderer(win, 'main');
  return win;
}

/**
 * corner: transparent, frameless, always-on-top, no taskbar entry, never takes focus.
 * monitor: an ordinary window for a second screen.
 */
export function createOverlayWindow(kind: 'corner' | 'monitor', bounds: Electron.Rectangle): BrowserWindow {
  const win =
    kind === 'corner'
      ? new BrowserWindow({
          ...bounds,
          frame: false,
          transparent: true,
          backgroundColor: '#00000000',
          resizable: false,
          maximizable: false,
          minimizable: false,
          fullscreenable: false,
          alwaysOnTop: true,
          skipTaskbar: true,
          focusable: false,
          hasShadow: false,
          show: false,
          title: 'ShotCaller overlay',
          webPreferences,
        })
      : new BrowserWindow({
          ...bounds,
          minWidth: 360,
          minHeight: 420,
          frame: false,
          backgroundColor: BG,
          show: false,
          title: 'ShotCaller overlay',
          icon: APP_ICON,
          webPreferences,
        });
  if (kind === 'corner') keepOutOfScreenCopies(win);
  loadRenderer(win, 'overlay', { mode: kind });
  return win;
}

/** The Fortnite second-monitor window: frameless, fills the given area, an ordinary window otherwise. */
/** The see-through layer drawn over Fortnite's full map (M). Click-through, never focused. */
export function createFnMapLayerWindow(bounds: Electron.Rectangle): BrowserWindow {
  const win = new BrowserWindow({
    ...bounds,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    focusable: false,
    hasShadow: false,
    show: false,
    title: 'ShotCaller map layer',
    webPreferences: { ...webPreferences, backgroundThrottling: false },
  });
  keepOutOfScreenCopies(win);
  loadRenderer(win, 'fnmaplayer');
  return win;
}

/** Never shown: listens to the PC's sound for the Fortnite chest reader (see electron/fortnite/audio.ts). */
export function createFortniteAudioWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 200,
    height: 100,
    show: false,
    skipTaskbar: true,
    focusable: false,
    title: 'ShotCaller audio',
    webPreferences: { ...webPreferences, backgroundThrottling: false, autoplayPolicy: 'no-user-gesture-required' },
  });
  loadRenderer(win, 'fnaudio');
  return win;
}

export function createArcMonitorWindow(bounds: Electron.Rectangle): BrowserWindow {
  const win = new BrowserWindow({
    ...bounds,
    minWidth: 800,
    minHeight: 500,
    frame: false,
    show: false,
    backgroundColor: BG,
    title: 'ShotCaller · ARC Raiders',
    icon: APP_ICON,
    webPreferences,
  });
  loadRenderer(win, 'arcmonitor');
  return win;
}

export function createFortniteMonitorWindow(bounds: Electron.Rectangle): BrowserWindow {
  const win = new BrowserWindow({
    ...bounds,
    minWidth: 800,
    minHeight: 500,
    frame: false,
    show: false,
    backgroundColor: BG,
    title: 'ShotCaller · Fortnite map',
    icon: APP_ICON,
    webPreferences: { ...webPreferences, backgroundThrottling: false },
  });
  loadRenderer(win, 'fnmonitor');
  return win;
}

/** The small Ask AI chat for a second monitor (Phase D2): an ordinary window, never over the game. */
export function createAiChatWindow(bounds: Electron.Rectangle): BrowserWindow {
  const win = new BrowserWindow({
    ...bounds,
    minWidth: 340,
    minHeight: 360,
    frame: false,
    show: false,
    backgroundColor: BG,
    title: 'ShotCaller · Ask AI',
    icon: APP_ICON,
    webPreferences,
  });
  loadRenderer(win, 'aichat');
  return win;
}

/**
 * AI module preview (Phase M1): an unseen window that draws one module so the AI gets a picture, the page text and
 * any errors back. Offscreen, so it can be captured without ever showing.
 */
export function createModulePreviewWindow(width: number, height: number, token: string): BrowserWindow {
  const win = new BrowserWindow({
    width,
    height,
    show: false,
    frame: false,
    backgroundColor: BG,
    title: 'ShotCaller · module preview',
    webPreferences: { ...webPreferences, offscreen: true, backgroundThrottling: false },
  });
  loadRenderer(win, 'modpreview', { token });
  return win;
}

/** AI modules on the second monitor while their game runs (M-Q10): an ordinary window, never over the game. */
export function createModuleMonitorWindow(bounds: Electron.Rectangle): BrowserWindow {
  const win = new BrowserWindow({
    ...bounds,
    minWidth: 360,
    minHeight: 300,
    frame: false,
    show: false,
    backgroundColor: BG,
    title: 'ShotCaller · modules',
    icon: APP_ICON,
    webPreferences,
  });
  loadRenderer(win, 'modmonitor');
  return win;
}
