import type { QRStyleConfig } from '../types/qr';

const TEMPLATES_STORAGE_KEY = 'qr_studio_pro_style_templates_v1';

export interface SavedStyleTemplate {
  id: string;
  name: string;
  createdAt: string;
  style: QRStyleConfig;
}

export function loadStyleTemplates(): SavedStyleTemplate[] {
  try {
    const raw = localStorage.getItem(TEMPLATES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveStyleTemplate(
  name: string,
  style: QRStyleConfig
): SavedStyleTemplate[] {
  const cleanName = name.trim();
  if (!cleanName) return loadStyleTemplates();

  const existing = loadStyleTemplates();
  const entry: SavedStyleTemplate = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    createdAt: new Date().toISOString(),
    style: { ...style },
  };
  const next = [entry, ...existing].slice(0, 20);
  try {
    localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota error (e.g. huge logo image)
  }
  return next;
}

export function deleteStyleTemplate(id: string): SavedStyleTemplate[] {
  const next = loadStyleTemplates().filter((t) => t.id !== id);
  try {
    localStorage.setItem(TEMPLATES_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}
