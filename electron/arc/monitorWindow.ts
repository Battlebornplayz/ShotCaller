import { screen, type BrowserWindow } from 'electron';
import { getSettings } from '../settings';
import { createArcMonitorWindow } from '../windows';

/**
 * The ARC Raiders page for a second screen: opens when the game starts and closes when it stops, without taking
 * focus from the game. With one screen it stays closed (it would cover the game); the hub can still open it.
 */

let win: BrowserWindow | null = null;
let running = false;

/** The chosen screen, else the first one that isn't the main one, else null (one screen). */
function targetDisplay(): Electron.Display | null {
  const all = screen.getAllDisplays();
  const want = getSettings().arc.monitor.displayId;
  const primary = screen.getPrimaryDisplay().id;
  return all.find((d) => d.id === want) ?? all.find((d) => d.id !== primary) ?? null;
}

function open(force: boolean): void {
  const display = targetDisplay() ?? (force ? screen.getPrimaryDisplay() : null);
  if (!display) return;
  if (win && !win.isDestroyed()) {
    win.setBounds(display.workArea);
    if (force) win.show();
    return;
  }
  const opened = createArcMonitorWindow(display.workArea);
  win = opened;
  opened.once('ready-to-show', () => (force ? opened.show() : opened.showInactive()));
  opened.on('closed', () => {
    if (win === opened) win = null;
  });
}

function close(): void {
  if (win && !win.isDestroyed()) win.close();
  win = null;
}

/** Called whenever the running games change. Only a start opens it, so closing it by hand sticks. */
export function syncArcMonitor(playing: boolean): void {
  const started = playing && !running;
  const stopped = !playing && running;
  running = playing;
  if (started && getSettings().arc.monitor.on) open(false);
  else if (stopped) close();
}

export function arcMonitorSettingsChanged(): void {
  if (!getSettings().arc.monitor.on) return close();
  if (running || (win && !win.isDestroyed())) open(false);
}

export function showArcMonitor(): void {
  open(true);
}
