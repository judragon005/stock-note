import React from 'react';
import { LayoutGrid, AlertTriangle, Table2, HelpCircle } from 'lucide-react';
import type { AiForceTaskTabKey } from '../../types/aiForceDashboard';
import { TermTooltip } from '../common/TermTooltip';

export interface TaskViewItem {
  key: AiForceTaskTabKey;
  label: string;
  icon: React.ReactNode;
  badge?: string;
  termId?: string;
}

export const TASK_VIEWS_CONFIG: TaskViewItem[] = [
  { key: 'TASK_1_COMPREHENSIVE', label: '1. 綜合戰情座艙', icon: <LayoutGrid size={14} />, badge: '10 模組', termId: 'viewTask1' },
  { key: 'TASK_2_TECHNICAL_ALERTS', label: '2. 風控與壓力測試', icon: <AlertTriangle size={14} />, badge: '即時', termId: 'viewTask2' },
  { key: 'TASK_5_RAW_DATA', label: '3. 原始數據與稽核', icon: <Table2 size={14} />, termId: 'viewTask5' },
];

export interface TaskViewsSwitcherProps {
  activeTab: AiForceTaskTabKey;
  onChangeTab: (tab: AiForceTaskTabKey) => void;
}

export const TaskViewsSwitcher: React.FC<TaskViewsSwitcherProps> = ({
  activeTab,
  onChangeTab,
}) => {
  return (
    <div
      data-testid="task-views-switcher"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '6px',
        backgroundColor: '#111114',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        boxShadow: 'inset 0 1px 0 0 rgba(255, 255, 255, 0.05)',
        borderRadius: '10px',
        padding: '5px 8px',
        overflowX: 'auto',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {TASK_VIEWS_CONFIG.map((task) => {
        const isActive = task.key === activeTab;
        return (
          <button
            key={task.key}
            type="button"
            data-testid={`task-tab-${task.key}`}
            onClick={() => onChangeTab(task.key)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              borderRadius: '7px',
              border: isActive ? '1px solid rgba(255, 122, 26, 0.5)' : '1px solid transparent',
              backgroundColor: isActive ? '#18181b' : 'transparent',
              color: isActive ? '#fafafa' : '#82828b',
              cursor: 'pointer',
              fontSize: '12px',
              fontWeight: isActive ? 700 : 500,
              whiteSpace: 'nowrap',
              transition: 'all 0.15s ease',
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', color: isActive ? '#ff7a1a' : '#82828b' }}>
                {task.icon}
              </span>
              <span>{task.label}</span>
            </span>
            {task.badge && (
              <span
                style={{
                  fontSize: '12px',
                  padding: '1px 6px',
                  borderRadius: '9999px',
                  backgroundColor: isActive ? 'rgba(255, 122, 26, 0.18)' : 'rgba(255, 255, 255, 0.06)',
                  color: isActive ? '#ff7a1a' : '#a1a1aa',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {task.badge}
              </span>
            )}
            {task.termId && (
              <TermTooltip termId={task.termId}>
                <span
                  aria-label={`${task.label} 說明`}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    color: '#82828b',
                    cursor: 'help',
                    marginLeft: '2px',
                  }}
                >
                  <HelpCircle size={12} />
                </span>
              </TermTooltip>
            )}
          </button>
        );
      })}
    </div>
  );
};

export default TaskViewsSwitcher;
