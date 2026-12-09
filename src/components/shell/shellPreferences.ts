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
