import { describe, it, expect } from 'vitest';
import { TASK_VIEWS_CONFIG } from './TaskViewsSwitcher';
import type { AiForceTaskTabKey } from '../../types/aiForceDashboard';

describe('TaskViewsSwitcher configuration & keys', () => {
  it('應該完整定義 3 大正交作戰頁籤設定 (Spec 0254 T3)', () => {
    expect(TASK_VIEWS_CONFIG).toHaveLength(3);
    const keys = TASK_VIEWS_CONFIG.map((t) => t.key);
    expect(keys).toContain<AiForceTaskTabKey>('TASK_1_COMPREHENSIVE');
    expect(keys).toContain<AiForceTaskTabKey>('TASK_2_TECHNICAL_ALERTS');
    expect(keys).toContain<AiForceTaskTabKey>('TASK_5_RAW_DATA');
    expect(keys).not.toContain<AiForceTaskTabKey>('TASK_3_KD_MA');
    expect(keys).not.toContain<AiForceTaskTabKey>('TASK_4_MACD');
  });

  it('應該具備繁體中文任務標籤、10 模組徽章與圖示', () => {
    const task1 = TASK_VIEWS_CONFIG.find((t) => t.key === 'TASK_1_COMPREHENSIVE');
    expect(task1?.label).toContain('綜合戰情座艙');
    expect(task1?.badge).toBe('10 模組');
    expect(task1?.icon).toBeDefined();
  });
});
