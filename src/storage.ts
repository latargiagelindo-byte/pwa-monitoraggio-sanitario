export type Medication = {
  id: string;
  name: string;
  dose: string;
  time: string;
  createdAt: string;
};

export type Intake = {
  id: string;
  medicationId: string;
  date: string;
  takenAt: string;
};

export type AppData = {
  version: 1;
  medications: Medication[];
  intakes: Intake[];
};

const KEY = "pwa-monitoraggio-sanitario:v1";

export function todayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function loadData(): AppData {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { version: 1, medications: [], intakes: [] };
    const parsed = JSON.parse(raw) as AppData;
    if (!parsed || parsed.version !== 1) return { version: 1, medications: [], intakes: [] };
    return {
      version: 1,
      medications: Array.isArray(parsed.medications) ? parsed.medications : [],
      intakes: Array.isArray(parsed.intakes) ? parsed.intakes : [],
    };
  } catch {
    return { version: 1, medications: [], intakes: [] };
  }
}

export function saveData(data: AppData): void {
  localStorage.setItem(KEY, JSON.stringify(data));
}

export function exportJson(data: AppData): string {
  return JSON.stringify(data, null, 2);
}

export function importJson(text: string): AppData {
  const parsed = JSON.parse(text) as AppData;
  if (!parsed || parsed.version !== 1) {
    throw new Error("Backup non riconosciuto.");
  }
  return {
    version: 1,
    medications: Array.isArray(parsed.medications) ? parsed.medications : [],
    intakes: Array.isArray(parsed.intakes) ? parsed.intakes : [],
  };
}
