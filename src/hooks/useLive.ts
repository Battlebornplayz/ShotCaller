import type { AiChatState } from '../../shared/ai';
import { useEffect, useState } from 'react';
import type { ScreenReadStatus, SkillshotData, SkillshotLiveState } from '../../shared/skillshot';
import type { ArcLiveState } from '../../shared/arcRaiders';
import type { SkillCollection } from '../../shared/skillshotCollection';
import type { FnLiveState, FnMapState, FnScreenStatus, FnShopState, FnStatsState } from '../../shared/fortnite';
import type { AuthState, DetectionState, HotkeyStatus, HubState, Library, OverlayState, Settings } from '../../shared/types';

/** Initial fetch plus live updates from the main process. */
function useLive<T>(get: () => Promise<T>, subscribe: (cb: (v: T) => void) => () => void): T | null {
  const [value, setValue] = useState<T | null>(null);
  useEffect(() => {
    let active = true;
    void get().then((v) => active && setValue(v));
    const unsubscribe = subscribe((v) => active && setValue(v));
    return () => {
      active = false;
      unsubscribe();
    };
    // get/subscribe are stable bridge functions
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return value;
}

const api = () => window.shotcaller;

export const useSettings = (): Settings | null => useLive(() => api().getSettings(), (cb) => api().onSettings(cb));
export const useLibrary = (): Library | null => useLive(() => api().getLibrary(), (cb) => api().onLibrary(cb));
export const useDetection = (): DetectionState | null => useLive(() => api().getDetection(), (cb) => api().onDetection(cb));
export const useOverlayState = (): OverlayState | null => useLive(() => api().getOverlayState(), (cb) => api().onOverlayState(cb));
export const useHotkeyStatus = (): HotkeyStatus | null => useLive(() => api().getHotkeyStatus(), (cb) => api().onHotkeyStatus(cb));
export const useAiChat = (): AiChatState | null => useLive(() => api().getAiChat(), (cb) => api().onAiChat(cb));
export const useAuth = (): AuthState | null => useLive(() => api().getAuthState(), (cb) => api().onAuthState(cb));

export const useSkillshot = (): SkillshotLiveState | null => useLive(() => api().getSkillshot(), (cb) => api().onSkillshot(cb));
export const useScreenStatus = (): ScreenReadStatus | null => useLive(() => api().getScreenStatus(), (cb) => api().onScreenStatus(cb));
export const useSkillCollection = (): SkillCollection | null =>
  useLive(() => api().getSkillCollection(), (cb) => api().onSkillCollection(cb));
/** Skill data changes only when the game updates; fetched once per window. */
export const useSkillshotData = (): SkillshotData | null => useLive(() => api().getSkillshotData(), () => () => undefined);

export const useHub = (): HubState | null => useLive(() => api().getHub(), (cb) => api().onHub(cb));

export const useFortnite = (): FnLiveState | null => useLive(() => api().getFortnite(), (cb) => api().onFortnite(cb));
export const useFortniteScreen = (): FnScreenStatus | null => useLive(() => api().getFortniteScreen(), (cb) => api().onFortniteScreen(cb));
export const useFortniteMap = (): FnMapState | null => useLive(() => api().getFortniteMap(), (cb) => api().onFortniteMap(cb));
export const useFortniteStats = (): FnStatsState | null => useLive(() => api().getFortniteStats(), (cb) => api().onFortniteStats(cb));
export const useFortniteShop = (): FnShopState | null => useLive(() => api().getFortniteShop(), (cb) => api().onFortniteShop(cb));

export const useArcLive = (): ArcLiveState | null => useLive(() => api().getArcLive(), (cb) => api().onArcLive(cb));

/** Loads a value and reloads it whenever the hub's data changes (or `deps` change). */
export function useHubQuery<T>(load: () => Promise<T>, deps: unknown[]): { value: T | null; loading: boolean; reload: () => void } {
  const hub = useHub();
  const [tick, setTick] = useState(0);
  const sig = JSON.stringify([...deps, hub?.revision ?? -1, tick]);
  // The last result and the request it answered; loading = it answers an older request.
  const [result, setResult] = useState<{ sig: string | null; value: T | null }>({ sig: null, value: null });
  useEffect(() => {
    let active = true;
    void load().then((value) => active && setResult({ sig, value }));
    return () => {
      active = false;
    };
    // load is recreated each render; sig decides when to refetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);
  return { value: result.value, loading: result.sig !== sig, reload: () => setTick((t) => t + 1) };
}
