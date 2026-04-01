// Centralized API client adapted to new backend spec
import JSZip from 'jszip';

export type StudentsHierarchyResponse = {
  students: string[];
  students_hierarhy: Record<string, string[]>;
};

export type RawHistoryItem = {
  date: string;
  original?: string[]; // array of original texts per phrase
  answer?: string[];   // array of AI answers per phrase
};

export type FlattenedHistoryItem = {
  date: string;
  original: string;
  answer: string | null;
};

const API_BASE = (import.meta as any).env?.VITE_API_BASE ?? 'http://germangh2002.fvds.ru/api/v1';

export async function fetchStudentsHierarchy(): Promise<StudentsHierarchyResponse> {
  const res = await fetch(`${API_BASE}/students_hierarhy`, {
    method: 'POST',
    headers: { 'Accept': 'application/json' },
  });
  if (!res.ok) throw new Error(`Failed to load students: ${res.status}`);
  const data = await res.json();
  return {
    students: data.students ?? [],
    students_hierarhy: data.students_hierarhy ?? {},
  };
}

// New API returns per-date aggregates: { date, original: string[], answer: string[] }
export async function fetchStudentHistory(name: string): Promise<FlattenedHistoryItem[]> {
  const res = await fetch(`${API_BASE}/get_student_history/${encodeURIComponent(name)}`);
  if (!res.ok) throw new Error(`Failed to load history: ${res.status}`);
  const raw: RawHistoryItem[] = await res.json();

  const flat: FlattenedHistoryItem[] = [];
  for (const item of raw) {
    const originals = item.original ?? [];
    const answers = item.answer ?? [];
    const max = Math.max(originals.length, answers.length);
    for (let i = 0; i < max; i++) {
      flat.push({
        date: item.date,
        original: originals[i] ?? '',
        answer: answers[i] ?? null,
      });
    }
  }
  return flat;
}

// Batch analysis endpoint now expects multipart form data: name + date
export async function runBatchAnalysis(name: string, date: string): Promise<Response> {
  const form = new FormData();
  form.append('name', name);
  form.append('date', date);
  const res = await fetch(`${API_BASE}/student_analize_record`, {
    method: 'POST',
    body: form,
  });
  return res;
}

export function getApiBase() {
  return API_BASE;
}

export type AudioMap = Record<number, { name: string; blob: Blob }>;

// Download a session ZIP and extract audio blobs mapped by phrase index (1-based)
export async function fetchSessionAudioArchive(name: string, date: string): Promise<AudioMap> {
  const url = `${API_BASE}/student_records?student=${encodeURIComponent(name)}&date=${encodeURIComponent(date)}`;
  const res = await fetch(url, { method: 'POST' });
  if (!res.ok) throw new Error(`Failed to download archive: ${res.status}`);
  const zipBlob = await res.blob();
  const zip = await JSZip.loadAsync(zipBlob);

  const audioMap: AudioMap = {};
  const audioFolder = 'source_audio/';
  const audioExt = ['.mp3', '.wav', '.m4a', '.ogg', '.flac'];

  const entries: Array<{ path: string; file: any }> = [];
  zip.forEach((path: string, file: any) => {
    if (file.dir) return;
    const lower = path.toLowerCase();
    const inFolder = lower.includes(audioFolder);
    const hasExt = audioExt.some(ext => lower.endsWith(ext));
    if (inFolder && hasExt) entries.push({ path, file });
  });

  // Sort by numeric filename if possible (e.g., source_audio/1.mp3, 2.mp3)
  entries.sort((a, b) => {
    const an = parseInt(a.path.replace(/[^0-9]/g, ''), 10) || 0;
    const bn = parseInt(b.path.replace(/[^0-9]/g, ''), 10) || 0;
    return an - bn;
  });

  for (const { path, file } of entries) {
    const blob = await file.async('blob');
    const idx = parseInt(path.replace(/[^0-9]/g, ''), 10) || 0;
    if (idx > 0) audioMap[idx] = { name: path.split('/').pop() || path, blob };
  }

  return audioMap;
}
