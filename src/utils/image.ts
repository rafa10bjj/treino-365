export interface CompressedPhoto {
  dataUrl: string;
  sizeKb: number;
}

const MAX_DIMENSION = 960;
const MAX_DATA_URL_LENGTH = 330000; // safely below 350KB Firestore rule cap

export async function compressWorkoutPhoto(file: File): Promise<CompressedPhoto> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Selecione um arquivo de imagem válido (JPG, PNG ou WebP).');
  }

  const imageBitmap = await loadImageFromFile(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(imageBitmap.width, imageBitmap.height));
  const width = Math.max(1, Math.round(imageBitmap.width * scale));
  const height = Math.max(1, Math.round(imageBitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Não foi possível processar a imagem no navegador.');
  }

  ctx.drawImage(imageBitmap, 0, 0, width, height);

  let quality = 0.78;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);

  while (dataUrl.length > MAX_DATA_URL_LENGTH && quality > 0.35) {
    quality -= 0.1;
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }

  if (dataUrl.length > MAX_DATA_URL_LENGTH) {
    // Resize down slightly more if still large
    const smallerCanvas = document.createElement('canvas');
    smallerCanvas.width = Math.round(width * 0.7);
    smallerCanvas.height = Math.round(height * 0.7);
    const smallCtx = smallerCanvas.getContext('2d');
    if (smallCtx) {
      smallCtx.drawImage(canvas, 0, 0, smallerCanvas.width, smallerCanvas.height);
      dataUrl = smallerCanvas.toDataURL('image/jpeg', 0.65);
    }
  }

  if (dataUrl.length > 349000) {
    throw new Error('A foto ficou muito grande mesmo após compressão. Tente outra imagem.');
  }

  const byteEstimate = Math.round((dataUrl.length * 3) / 4);
  return {
    dataUrl,
    sizeKb: Math.max(1, Math.round(byteEstimate / 1024)),
  };
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Não foi possível carregar a imagem selecionada.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Erro ao ler o arquivo da imagem.'));
    reader.readAsDataURL(file);
  });
}
