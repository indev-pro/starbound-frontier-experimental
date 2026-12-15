import { useEffect, useState } from 'react';

const processedSpriteCache = new Map<string, string>();
const inFlightSprites = new Map<string, Promise<string>>();

function processOpaqueBlackSpaceSprite(src: string): Promise<string> {
  const cached = processedSpriteCache.get(src);
  if (cached) return Promise.resolve(cached);

  const pending = inFlightSprites.get(src);
  if (pending) return pending;

  const task = new Promise<string>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        const width = img.naturalWidth || img.width;
        const height = img.naturalHeight || img.height;
        if (!width || !height) {
          resolve(src);
          return;
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(src);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        const imageData = ctx.getImageData(0, 0, width, height);
        const { data } = imageData;

        // Check corners: if already transparent or not a dark-space backdrop, return original
        const cornerIdx = 0;
        const cMax = Math.max(data[cornerIdx], data[cornerIdx + 1], data[cornerIdx + 2]);
        const cAlpha = data[cornerIdx + 3];
        if (cAlpha < 245 || cMax > 28) {
          processedSpriteCache.set(src, src);
          resolve(src);
          return;
        }

        const total = width * height;
        const visited = new Uint8Array(total);
        const queue = new Int32Array(total);
        let head = 0;
        let tail = 0;

        const isSpaceBlack = (pixelIdx: number): boolean => {
          const o = pixelIdx * 4;
          return Math.max(data[o], data[o + 1], data[o + 2]) <= 20;
        };

        const enqueueIfBlack = (x: number, y: number) => {
          const pIdx = y * width + x;
          if (visited[pIdx]) return;
          if (!isSpaceBlack(pIdx)) return;
          visited[pIdx] = 1;
          queue[tail++] = pIdx;
        };

        // Seed flood-fill from all 4 outer borders
        for (let x = 0; x < width; x++) {
          enqueueIfBlack(x, 0);
          enqueueIfBlack(x, height - 1);
        }
        for (let y = 1; y < height - 1; y++) {
          enqueueIfBlack(0, y);
          enqueueIfBlack(width - 1, y);
        }

        while (head < tail) {
          const curr = queue[head++];
          data[curr * 4 + 3] = 0;

          const x = curr % width;
          const y = (curr - x) / width;

          if (x > 0) enqueueIfBlack(x - 1, y);
          if (x + 1 < width) enqueueIfBlack(x + 1, y);
          if (y > 0) enqueueIfBlack(x, y - 1);
          if (y + 1 < height) enqueueIfBlack(x, y + 1);
        }

        // Soft 1-pixel anti-alias edge feathering on immediate neighbors of cleared space
        for (let p = 0; p < total; p++) {
          if (visited[p]) continue;
          const x = p % width;
          const y = (p - x) / width;
          const touchesSpace =
            (x > 0 && visited[p - 1] === 1) ||
            (x + 1 < width && visited[p + 1] === 1) ||
            (y > 0 && visited[p - width] === 1) ||
            (y + 1 < height && visited[p + width] === 1);

          if (!touchesSpace) continue;

          const o = p * 4;
          const lum = Math.max(data[o], data[o + 1], data[o + 2]);
          if (lum < 44) {
            const t = Math.max(0, Math.min(1, (lum - 16) / 28));
            data[o + 3] = Math.round(t * 255);
          }
        }

        ctx.putImageData(imageData, 0, 0);
        const resultUrl = canvas.toDataURL('image/png');
        processedSpriteCache.set(src, resultUrl);
        resolve(resultUrl);
      } catch {
        resolve(src);
      }
    };

    img.onerror = () => resolve(src);
    img.src = src;
  }).finally(() => {
    inFlightSprites.delete(src);
  });

  inFlightSprites.set(src, task);
  return task;
}

export function useTransparentSpaceSprite(src?: string): string | undefined {
  const [resolved, setResolved] = useState<string | undefined>(() =>
    src ? processedSpriteCache.get(src) ?? src : undefined
  );

  useEffect(() => {
    if (!src) {
      setResolved(undefined);
      return;
    }

    const cached = processedSpriteCache.get(src);
    if (cached) {
      setResolved(cached);
      return;
    }

    if (src.toLowerCase().endsWith('.png')) {
      setResolved(src);
      return;
    }

    let cancelled = false;
    setResolved(src);
    processOpaqueBlackSpaceSprite(src).then((out) => {
      if (!cancelled) {
        setResolved(out);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [src]);

  return resolved;
}
