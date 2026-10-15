import { Batch } from '../types/database.types';
import { supabaseDataService } from './supabase-data-service';

export const INITIAL_BATCHES: Batch[] = [
  {
    id: '22222222-2222-2222-2222-000000000001',
    name: 'BBA 01',
    code: 'BB1',
    batch_number: 1,
    admission_year: 2016,
    graduation_year: 2020,
    status: 'graduated',
    description: 'The pioneering undergraduate batch of IBA, University of Rajshahi.',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: '22222222-2222-2222-2222-000000000002',
    name: 'BBA 02',
    code: 'BB2',
    batch_number: 2,
    admission_year: 2017,
    graduation_year: 2021,
    status: 'graduated',
    description: 'Second undergraduate batch of IBA RU.',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: '22222222-2222-2222-2222-000000000003',
    name: 'BBA 03',
    code: 'BB3',
    batch_number: 3,
    admission_year: 2018,
    graduation_year: 2022,
    status: 'graduated',
    description: 'Third undergraduate batch of IBA RU.',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: '22222222-2222-2222-2222-000000000004',
    name: 'BBA 04',
    code: 'BB4',
    batch_number: 4,
    admission_year: 2019,
    graduation_year: 2023,
    status: 'graduated',
    description: 'Fourth undergraduate batch of IBA RU.',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: '22222222-2222-2222-2222-000000000005',
    name: 'BBA 05',
    code: 'BB5',
    batch_number: 5,
    admission_year: 2020,
    graduation_year: 2024,
    status: 'graduated',
    description: 'Fifth undergraduate batch of IBA RU.',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: '22222222-2222-2222-2222-000000000006',
    name: 'BBA 06',
    code: 'BB6',
    batch_number: 6,
    admission_year: 2021,
    graduation_year: 2025,
    status: 'graduated',
    description: 'Sixth undergraduate batch of IBA RU.',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: '22222222-2222-2222-2222-000000000007',
    name: 'BBA 07',
    code: 'BB7',
    batch_number: 7,
    admission_year: 2022,
    graduation_year: 2026,
    status: 'graduated',
    description: 'Seventh undergraduate batch of IBA RU.',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: '22222222-2222-2222-2222-000000000008',
    name: 'BBA 08',
    code: 'BB8',
    batch_number: 8,
    admission_year: 2023,
    graduation_year: null,
    status: 'current',
    description: 'Current 4th year undergraduate batch of IBA RU.',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: '22222222-2222-2222-2222-000000000009',
    name: 'BBA 09',
    code: 'BB9',
    batch_number: 9,
    admission_year: 2024,
    graduation_year: null,
    status: 'current',
    description: 'Current 3rd year undergraduate batch of IBA RU.',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: '22222222-2222-2222-2222-000000000010',
    name: 'BBA 10',
    code: 'BB10',
    batch_number: 10,
    admission_year: 2025,
    graduation_year: null,
    status: 'current',
    description: 'Current 2nd year undergraduate batch of IBA RU.',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: '22222222-2222-2222-2222-000000000011',
    name: 'BBA 11',
    code: 'BB11',
    batch_number: 11,
    admission_year: 2026,
    graduation_year: null,
    status: 'current',
    description: 'BBA cohort admitted in 2026.',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  }
];

const STORAGE_KEY = 'iba_batches_v2';

function loadBatches(): Batch[] {
  if (typeof localStorage === 'undefined') return [...INITIAL_BATCHES];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [...INITIAL_BATCHES];
    const parsed = JSON.parse(raw) as Batch[];
    if (!Array.isArray(parsed) || parsed.length === 0) return [...INITIAL_BATCHES];
    return parsed;
  } catch {
    return [...INITIAL_BATCHES];
  }
}

class BatchService {
  private batches: Batch[] = loadBatches();
  private listeners = new Set<() => void>();

  constructor() {
    void this.refreshFromSupabase();
  }

  public async refreshFromSupabase(): Promise<void> {
    try {
      if (!supabaseDataService.isConnected()) return;
      const remote = await supabaseDataService.fetchBatches();
      if (remote && remote.length > 0) {
        this.batches = remote;
        this.persist();
        this.notify();
      }
    } catch {
      // Non-blocking fallback
    }
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((listener) => listener());
  }

  private persist() {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(this.batches));
  }

  public getAllBatches(): Batch[] {
    return [...this.batches].sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
  }

  public getBatchByCode(code: string): Batch | undefined {
    const query = code.trim().toLowerCase().replace(/\s+/g, '');
    return this.batches.find(b => 
      b.code.toLowerCase().replace(/\s+/g, '') === query ||
      b.name.toLowerCase().replace(/\s+/g, '') === query
    );
  }

  public getBatchById(id: string): Batch | undefined {
    return this.batches.find(b => b.id === id);
  }

  public createBatch(batch: Omit<Batch, 'id' | 'created_at' | 'updated_at'>): { success: boolean; message: string; batch?: Batch } {
    const code = batch.code.trim().toUpperCase().replace(/\s+/g, '');
    const name = batch.name.trim();
    if (!code || !name) {
      return { success: false, message: 'Batch name and code are required.' };
    }
    if (this.getBatchByCode(code) || this.getBatchByCode(name)) {
      return { success: false, message: `${code} already exists.` };
    }

    const newBatch: Batch = {
      ...batch,
      name,
      code,
      id: `batch-${code.toLowerCase()}`,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    this.batches.push(newBatch);
    this.persist();
    this.notify();
    return { success: true, message: `${name} added.`, batch: newBatch };
  }

  public deleteBatch(id: string): { success: boolean; message: string } {
    const batch = this.getBatchById(id);
    if (!batch) return { success: false, message: 'Batch not found.' };
    this.batches = this.batches.filter((item) => item.id !== id);
    this.persist();
    this.notify();
    return { success: true, message: `${batch.name} deleted.` };
  }
}

export const batchService = new BatchService();
