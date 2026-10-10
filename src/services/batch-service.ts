import { Batch } from '../types/database.types';

export const INITIAL_BATCHES: Batch[] = [
  {
    id: 'batch-bb1',
    name: 'BBA 01',
    code: 'BB1',
    admission_year: 2016,
    graduation_year: 2020,
    status: 'graduated',
    description: 'The pioneering undergraduate batch of IBA, University of Rajshahi.',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'batch-bb2',
    name: 'BBA 02',
    code: 'BB2',
    admission_year: 2017,
    graduation_year: 2021,
    status: 'graduated',
    description: 'Second undergraduate batch of IBA RU.',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'batch-bb3',
    name: 'BBA 03',
    code: 'BB3',
    admission_year: 2018,
    graduation_year: 2022,
    status: 'graduated',
    description: 'Third undergraduate batch of IBA RU.',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'batch-bb4',
    name: 'BBA 04',
    code: 'BB4',
    admission_year: 2019,
    graduation_year: 2023,
    status: 'graduated',
    description: 'Fourth undergraduate batch of IBA RU.',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'batch-bb5',
    name: 'BBA 05',
    code: 'BB5',
    admission_year: 2020,
    graduation_year: 2024,
    status: 'graduated',
    description: 'Fifth undergraduate batch of IBA RU.',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'batch-bb6',
    name: 'BBA 06',
    code: 'BB6',
    admission_year: 2021,
    graduation_year: 2025,
    status: 'graduated',
    description: 'Sixth undergraduate batch of IBA RU (Graduated). Source of the initial data.',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'batch-bb7',
    name: 'BBA 07',
    code: 'BB7',
    admission_year: 2022,
    graduation_year: null,
    status: 'current',
    description: 'BBA cohort admitted in 2022.',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'batch-bb8',
    name: 'BBA 08',
    code: 'BB8',
    admission_year: 2023,
    graduation_year: null,
    status: 'current',
    description: 'BBA cohort admitted in 2023.',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'batch-bb9',
    name: 'BBA 09',
    code: 'BB9',
    admission_year: 2024,
    graduation_year: null,
    status: 'current',
    description: 'BBA cohort admitted in 2024.',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'batch-bb10',
    name: 'BBA 10',
    code: 'BB10',
    admission_year: 2025,
    graduation_year: null,
    status: 'current',
    description: 'BBA cohort admitted in 2025.',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  },
  {
    id: 'batch-bb11',
    name: 'BBA 11',
    code: 'BB11',
    admission_year: 2026,
    graduation_year: null,
    status: 'current',
    description: 'BBA cohort admitted in 2026.',
    created_at: '2024-01-01T00:00:00Z',
    updated_at: '2024-01-01T00:00:00Z'
  }
];

const STORAGE_KEY = 'iba_batches';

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
