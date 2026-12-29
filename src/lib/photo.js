const MAX_SIDE = 1024;

export function fit(width, height) {
  const f = Math.min(1, MAX_SIDE / Math.max(width, height));
  return { width: Math.round(width * f), height: Math.round(height * f) };
}

/** Verkleinert ein Foto, bevor es das Gerät verlässt. Standort und andere Zusatzdaten fallen dabei weg. */
export async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const canvas = document.createElement('canvas');
    Object.assign(canvas, fit(img.naturalWidth, img.naturalHeight));
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL('image/jpeg', 0.8).split(',')[1];
    if (!data) throw new Error('Foto leer');
    return { mediaType: 'image/jpeg', data };
  } finally { URL.revokeObjectURL(url); }
}
