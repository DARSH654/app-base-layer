// Shared user photos data — real captured/uploaded/generated user photos
export interface ScanItem {
  id: string;
  date: string;
  timestamp: number;
  score?: number;
  skinType?: string;
  image: any;
  status?: string;
}

// Empty array — no placeholder images!
export const MOCK_SCANS: ScanItem[] = [];
