import React from 'react';
import { Globe, Save } from 'lucide-react';

export interface GlobalProxyConfigCardProps {
  customProxyUrl: string;
  onCustomProxyUrlChange: (url: string) => void;
  onSaveProxy: () => void;
}

export const GlobalProxyConfigCard: React.FC<GlobalProxyConfigCardProps> = ({
  customProxyUrl,
  onCustomProxyUrlChange,
  onSaveProxy,
}) => {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '10px',
        background: '#111114',
        border: '1px solid var(--border-color)',
        borderRadius: '10px',
        padding: '10px 14px',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: '1 1 300px' }}>
        <Globe size={16} color="#a1a1aa" />
        <label style={{ fontSize: '0.78rem', fontWeight: 700, color: '#fafafa', whiteSpace: 'nowrap' }}>
          自訂代理伺服器端點 (Proxy URL):
        </label>
        <input
          type="text"
          data-testid="input-custom-proxy-url"
          value={customProxyUrl}
          onChange={(e) => onCustomProxyUrlChange(e.target.value)}
          placeholder="例: https://my-custom-proxy.workers.dev (選填，自建 Cloudflare Worker)"
          style={{
            flex: 1,
            background: '#09090b',
            border: '1px solid var(--border-hover)',
            borderRadius: '6px',
            padding: '5px 10px',
            fontSize: '0.78rem',
            color: '#fafafa',
            outline: 'none',
          }}
        />
      </div>
      <button
        type="button"
        data-testid="btn-save-proxy-url"
        onClick={onSaveProxy}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          padding: '6px 14px',
          borderRadius: '6px',
          background: '#ff7a1a',
          border: 'none',
          color: '#09090b',
          fontSize: '0.76rem',
          fontWeight: 700,
          cursor: 'pointer',
        }}
      >
        <Save size={13} />
        儲存代理
      </button>
    </div>
  );
};
