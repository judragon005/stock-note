export type SettingsDomainTab = 'brokers' | 'credentials' | 'lakehouse' | 'vault';

export interface ControlPlaneHealthSummary {
  runtimeMode: 'nas' | 'local';
  activeVaultKeysCount: number;
  lakehouseGapCount: number;
  indexedDbHealthy: boolean;
  unsplitTaxTradeCount: number;
}
