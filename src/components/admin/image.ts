import { api, getSync } from '@/store/admin';

/**
 * Photos the admin picks are shrunk in the browser first (long side `max` px, JPEG), then either uploaded to
 * Vercel Blob (public URL stored on the piece) or, when no Blob store is connected, kept inside the piece as a
 * small data URL so the shop still works.
 */

async function drawn(file: File, max: number) {
  if (!file.type.startsWith('image/')) throw new Error('Choose a picture file (JPG, PNG or WebP).');
  if (file.size > 25 * 1024 * 1024) throw new Error('That picture is over 25 MB. Choose a smaller one.');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('That picture could not be read. Try a JPG or PNG.'));
      i.src = url;
    });
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * k));
    const h = Math.max(1, Math.round(img.naturalHeight * k));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (!g) throw new Error('This browser cannot resize pictures.');
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, w, h);
    g.drawImage(img, 0, 0, w, h);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function fileToDataUrl(file: File, max = 560, quality = 0.74): Promise<string> {
  return (await drawn(file, max)).toDataURL('image/jpeg', quality);
}

async function fileToBlob(file: File, max: number, quality: number): Promise<Blob> {
  const c = await drawn(file, max);
  const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, 'image/jpeg', quality));
  if (!blob) throw new Error('This browser cannot resize pictures.');
  return blob;
}

/** Returns the address to store on the piece: a Blob URL when photo storage is connected, else a small data URL. */
export async function uploadImage(file: File, name: string, max = 1400): Promise<string> {
  if (getSync().photos) {
    const blob = await fileToBlob(file, max, 0.86);
    const form = new FormData();
    form.set('file', new File([blob], 'photo.jpg', { type: 'image/jpeg' }));
    form.set('name', name || 'photo');
    const r = await api<{ ok: boolean; url?: string; inline?: boolean }>('/api/admin/upload', { form });
    if (r.url) return r.url;
  }
  return fileToDataUrl(file, Math.min(max, 560), 0.74);
}

export const kb = (dataUrl: string) => Math.max(1, Math.round((dataUrl.length * 0.75) / 1024));
