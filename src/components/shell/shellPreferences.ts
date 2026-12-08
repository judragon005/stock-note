import type { UiShellMode } from './actionSurfaceLedger';

export const UI_SHELL_STORAGE_KEY = 'stock_tracker_ui_shell';
export const RAIL_COLLAPSED_STORAGE_KEY = 'stock_tracker_rail_collapsed';

export interface StorageLike {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

/**
 * 解析外殼模式：網址查詢參數 (?shell=v9|v10) > 本機儲存 > 預設 v10
 */
export function resolveUiShellMode(
  search?: string,
  storage: StorageLike | null = getDefaultStorage()
): UiShellMode {
  const rawSearch =
    search !== undefined
      ? search
      : typeof window !== 'undefined' && window.location
        ? window.location.search
        : '';

  if (rawSearch) {
    try {
      const params = new URLSearchParams(rawSearch);
      const q = params.get('shell');
      if (q === 'v9' || q === 'v10') {
        return q;
      }
    } catch {
      // 忽略異常查詢字串
    }
  }

  try {
    const saved = storage?.getItem(UI_SHELL_STORAGE_KEY);
    if (saved === 'v9' || saved === 'v10') {
      return saved;
    }
  } catch {
    // 忽略儲存存取異常
  }

  return 'v10';
}

/**
 * 解析左側導覽軌初始折疊狀態：
 * - 優先使用本機手動記憶偏好
 * - 無記憶時，1024px–1366px 中窄桌機預設折疊 (60px) 以保護戰情室雙欄寬度
 */
export function resolveInitialRailCollapsed(
  viewportWidth?: number,
  storage: StorageLike | null = getDefaultStorage()
): boolean {
  try {
    const saved = storage?.getItem(RAIL_COLLAPSED_STORAGE_KEY);
    if (saved === 'true') return true;
    if (saved === 'false') return false;
  } catch {
    // 忽略儲存存取異常
  }

  const width =
    viewportWidth !== undefined
      ? viewportWidth
      : typeof window !== 'undefined'
        ? window.innerWidth
        : 1440;

  return width >= 1024 && width <= 1366;
}

export function persistUiShellMode(
  mode: UiShellMode,
  storage: StorageLike | null = getDefaultStorage()
): void {
  try {
    storage?.setItem(UI_SHELL_STORAGE_KEY, mode);
  } catch {
    // 忽略無痕模式儲存失敗
  }
}

export function persistRailCollapsed(
  collapsed: boolean,
  storage: StorageLike | null = getDefaultStorage()
): void {
  try {
    storage?.setItem(RAIL_COLLAPSED_STORAGE_KEY, collapsed ? 'true' : 'false');
  } catch {
    // 忽略無痕模式儲存失敗
  }
}
