import { SHIP_CLASSES } from '../data/commodities';

const spriteCanvasCache = new Map<string, HTMLCanvasElement>();
const spriteStatus = new Map<string, 'loading' | 'loaded' | 'error'>();
const spriteListeners = new Set<() => void>();

export function subscribeShipSprites(listener: () => void): () => void {
  spriteListeners.add(listener);
  return () => {
    spriteListeners.delete(listener);
  };
}

function notifySpriteListeners() {
  for (const listener of spriteListeners) {
    listener();
  }
}

function buildTransparentShipSprite(img: HTMLImageElement): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const dim = 160;
  const tmp = document.createElement('canvas');
  tmp.width = dim;
  tmp.height = dim;
  const tctx = tmp.getContext('2d');
  if (!tctx) return null;

  tctx.drawImage(img, 0, 0, dim, dim);
  const imgData = tctx.getImageData(0, 0, dim, dim);
  const data = imgData.data;
  const total = dim * dim;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isBg = (idx: number) => {
    const p = idx * 4;
    return data[p] < 22 && data[p + 1] < 22 && data[p + 2] < 22;
  };

  for (let x = 0; x < dim; x++) {
    const top = x;
    const bot = (dim - 1) * dim + x;
    if (!visited[top] && isBg(top)) {
      visited[top] = 1;
      queue[tail++] = top;
    }
    if (!visited[bot] && isBg(bot)) {
      visited[bot] = 1;
      queue[tail++] = bot;
    }
  }
  for (let y = 0; y < dim; y++) {
    const left = y * dim;
    const right = y * dim + (dim - 1);
    if (!visited[left] && isBg(left)) {
      visited[left] = 1;
      queue[tail++] = left;
    }
    if (!visited[right] && isBg(right)) {
      visited[right] = 1;
      queue[tail++] = right;
    }
  }

  while (head < tail) {
    const idx = queue[head++];
    data[idx * 4 + 3] = 0;
    const x = idx % dim;
    const y = (idx - x) / dim;
    const neighbors = [
      x > 0 ? idx - 1 : -1,
      x < dim - 1 ? idx + 1 : -1,
      y > 0 ? idx - dim : -1,
      y < dim - 1 ? idx + dim : -1,
    ];
    for (const n of neighbors) {
      if (n >= 0 && !visited[n]) {
        if (isBg(n)) {
          visited[n] = 1;
          queue[tail++] = n;
        } else {
          const np = n * 4;
          const maxC = Math.max(data[np], data[np + 1], data[np + 2]);
          if (maxC < 44) {
            data[np + 3] = Math.round(((maxC - 12) / 32) * 255);
          }
        }
      }
    }
  }

  tctx.putImageData(imgData, 0, 0);

  // Auto-crop tight around the visible ship hull so 40x40 renders crisply without dead margin
  let minX = dim;
  let minY = dim;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < dim; y++) {
    for (let x = 0; x < dim; x++) {
      if (data[(y * dim + x) * 4 + 3] > 16) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX <= minX || maxY <= minY) {
    return tmp;
  }

  const cw = maxX - minX + 1;
  const ch = maxY - minY + 1;
  const off = document.createElement('canvas');
  off.width = dim;
  off.height = dim;
  const octx = off.getContext('2d');
  if (!octx) return tmp;

  const pad = 6;
  const avail = dim - pad * 2;
  const fitScale = Math.min(avail / cw, avail / ch);
  const dw = cw * fitScale;
  const dh = ch * fitScale;
  octx.drawImage(tmp, minX, minY, cw, ch, (dim - dw) / 2, (dim - dh) / 2, dw, dh);
  return off;
}

function getShipSpriteCanvas(classId: string, imagePath?: string): HTMLCanvasElement | null {
  const shipDef = SHIP_CLASSES.find((s) => s.id === classId);
  const srcPath = imagePath || shipDef?.imagePath || `/src/assets/images/ships/${classId}.jpg`;

  const status = spriteStatus.get(srcPath);
  if (status === 'loaded') {
    return spriteCanvasCache.get(srcPath) ?? null;
  }
  if (status === 'error') {
    return null;
  }
  if (!status && typeof Image !== 'undefined') {
    spriteStatus.set(srcPath, 'loading');
    const img = new Image();
    img.onload = () => {
      const processed = buildTransparentShipSprite(img);
      if (processed) {
        spriteCanvasCache.set(srcPath, processed);
        spriteStatus.set(srcPath, 'loaded');
        notifySpriteListeners();
      } else {
        spriteStatus.set(srcPath, 'error');
      }
    };
    img.onerror = () => {
      spriteStatus.set(srcPath, 'error');
    };
    img.src = srcPath;
  }
  return null;
}

/**
 * Renders a crisp top-down 2D starship sprite onto a CanvasRenderingContext2D.
 * Uses the regular-size ship images in /src/assets/images/ships/ (nose pointing LEFT / -X),
 * scaled to 56x56 pixels (`const size = 56;`), with vector fallback while loading.
 */
export function drawShipSprite(
  ctx: CanvasRenderingContext2D,
  classId: string,
  x: number,
  y: number,
  angle: number,
  scale: number,
  isMoving: boolean,
  animPhase = 0,
  imagePath?: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Subtle navigation beacon / ambient ship halo
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 34);
  halo.addColorStop(0, 'rgba(245, 158, 11, 0.28)');
  halo.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();

  const flicker = isMoving ? 0.85 + Math.sin(animPhase * 28) * 0.15 : 0.7;
  const plumeLen = isMoving ? 15 * flicker : 6.5;

  const drawThrusterPlume = (tx: number, ty: number, width: number, length: number) => {
    const grad = ctx.createLinearGradient(tx, ty, tx - length, ty);
    grad.addColorStop(0, 'rgba(186, 230, 253, 0.95)');
    grad.addColorStop(0.35, 'rgba(56, 189, 248, 0.75)');
    grad.addColorStop(0.75, 'rgba(245, 158, 11, 0.45)');
    grad.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(tx, ty - width);
    ctx.lineTo(tx - length, ty);
    ctx.lineTo(tx, ty + width);
    ctx.closePath();
    ctx.fill();
  };

  const spriteCanvas = getShipSpriteCanvas(classId, imagePath);
  if (spriteCanvas) {
    const size = 56;
    ctx.save();
    // Existing ship paintings in src/assets/images/ships/ point LEFT (-X);
    // rotate 180deg so the nose points along +X (direction of `angle`).
    ctx.rotate(Math.PI);
    ctx.drawImage(spriteCanvas, -size / 2, -size / 2, size, size);
    ctx.restore();

    ctx.restore();
    return;
  }

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (classId === 'goliath') {
    // Heavy Bulk Freighter: twin engine sponsons + 4 cargo pods along central spine
    drawThrusterPlume(-13, -6.5, 2.2, plumeLen);
    drawThrusterPlume(-13, 6.5, 2.2, plumeLen);

    // Rear engine block & lateral sponsons
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#07090E';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-13, -9.5);
    ctx.lineTo(-5, -9.5);
    ctx.lineTo(-4, -5);
    ctx.lineTo(-4, 5);
    ctx.lineTo(-5, 9.5);
    ctx.lineTo(-13, 9.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Central spine & armored prow
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(15, -3.5);
    ctx.lineTo(17, 0);
    ctx.lineTo(15, 3.5);
    ctx.lineTo(-10, 3.5);
    ctx.lineTo(-10, -3.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 4 Modular Cargo Containers (Amber & Slate)
    const podPositions = [
      { px: 1, py: -7.2 },
      { px: 1, py: 2.6 },
      { px: 7.5, py: -7.2 },
      { px: 7.5, py: 2.6 },
    ];
    for (const pod of podPositions) {
      ctx.fillStyle = '#D97706';
      ctx.fillRect(pod.px, pod.py, 5.2, 4.6);
      ctx.strokeStyle = '#07090E';
      ctx.lineWidth = 0.9;
      ctx.strokeRect(pod.px, pod.py, 5.2, 4.6);
    }

    // Command bridge & amber highlight
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(-10, -2.5, 4, 5);
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(11.5, -1.6, 2.6, 3.2);
  } else if (classId === 'valkyrie') {
    // Armed Blockade Runner: swept wings, nose cannons, triple thrusters
    drawThrusterPlume(-11, -4.5, 1.7, plumeLen * 0.9);
    drawThrusterPlume(-12, 0, 2.1, plumeLen * 1.15);
    drawThrusterPlume(-11, 4.5, 1.7, plumeLen * 0.9);

    // Nose laser barrels
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(7, -4.2);
    ctx.lineTo(15, -3.5);
    ctx.moveTo(7, 4.2);
    ctx.lineTo(15, 3.5);
    ctx.stroke();

    // Main swept hull
    ctx.fillStyle = '#3F4A5C';
    ctx.strokeStyle = '#07090E';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(5, 4);
    ctx.lineTo(-6, 12.5);
    ctx.lineTo(-11, 10.5);
    ctx.lineTo(-8, 4);
    ctx.lineTo(-11, 0);
    ctx.lineTo(-8, -4);
    ctx.lineTo(-11, -10.5);
    ctx.lineTo(-6, -12.5);
    ctx.lineTo(5, -4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Accent wing stripes (Rose & Amber)
    ctx.strokeStyle = '#FB7185';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(2, -4.8);
    ctx.lineTo(-6.5, -10.2);
    ctx.moveTo(2, 4.8);
    ctx.lineTo(-6.5, 10.2);
    ctx.stroke();

    // Dorsal spine
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.moveTo(11, 0);
    ctx.lineTo(-5, 2.2);
    ctx.lineTo(-5, -2.2);
    ctx.closePath();
    ctx.fill();

    // Canopy
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.ellipse(5.5, 0, 3.2, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (classId === 'mule' || classId === 'mule_cargo') {
    // Merchant Cargo Ship: compact twin-container utility freighter
    drawThrusterPlume(-11, -4.5, 1.7, plumeLen);
    drawThrusterPlume(-11, 4.5, 1.7, plumeLen);

    // Stern engine frame
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#07090E';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-11, -7, 6, 14);
    ctx.strokeRect(-11, -7, 6, 14);

    // Central spine & armored cab
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(13, -3.2);
    ctx.lineTo(15, 0);
    ctx.lineTo(13, 3.2);
    ctx.lineTo(-9, 3.2);
    ctx.lineTo(-9, -3.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Twin cargo containers
    ctx.fillStyle = '#D97706';
    ctx.fillRect(-3.5, -7.2, 10, 4.2);
    ctx.fillRect(-3.5, 3.0, 10, 4.2);
    ctx.strokeStyle = '#07090E';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(-3.5, -7.2, 10, 4.2);
    ctx.strokeRect(-3.5, 3.0, 10, 4.2);

    // Bridge viewport
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(9.5, -1.6, 2.5, 3.2);
  } else if (classId === 'heron_taxi') {
    // Passenger Taxi Shuttle: sleek wide-cabin commuter starliner
    drawThrusterPlume(-11, -3.8, 1.6, plumeLen);
    drawThrusterPlume(-11, 3.8, 1.6, plumeLen);

    // Rounded fuselage & swept stabilizers
    ctx.fillStyle = '#64748B';
    ctx.strokeStyle = '#07090E';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(9, 4.5);
    ctx.lineTo(-4, 6.2);
    ctx.lineTo(-10, 9.5);
    ctx.lineTo(-11, 5);
    ctx.lineTo(-9.5, 0);
    ctx.lineTo(-11, -5);
    ctx.lineTo(-10, -9.5);
    ctx.lineTo(-4, -6.2);
    ctx.lineTo(9, -4.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Passenger cabin stripe & illuminated windows
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(-5, -2.5, 11, 5);
    ctx.fillStyle = '#FBBF24';
    for (const wx of [-3, 0, 3]) {
      ctx.fillRect(wx, -1.7, 1.8, 1.1);
      ctx.fillRect(wx, 0.6, 1.8, 1.1);
    }

    // Forward flight deck
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.ellipse(9.5, 0, 2.6, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (classId === 'pathfinder') {
    // Balanced Free Trader: tapered body + twin outrigger nacelles
    drawThrusterPlume(-11, -6.5, 1.8, plumeLen);
    drawThrusterPlume(-11, 6.5, 1.8, plumeLen);

    // Wing struts
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#07090E';
    ctx.lineWidth = 1.1;
    ctx.fillRect(-7, -8, 6, 16);
    ctx.strokeRect(-7, -8, 6, 16);

    // Twin engine pods
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.roundRect(-11.5, -9.2, 10.5, 3.8, 1.2);
    ctx.roundRect(-11.5, 5.4, 10.5, 3.8, 1.2);
    ctx.fill();
    ctx.stroke();

    // Central merchantman hull
    ctx.fillStyle = '#64748B';
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(8, 4.2);
    ctx.lineTo(-9, 4.6);
    ctx.lineTo(-11, 0);
    ctx.lineTo(-9, -4.6);
    ctx.lineTo(8, -4.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Amber hull trim
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(-5, -2, 8, 4);

    // Cockpit viewport
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.ellipse(8.2, 0, 2.6, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Sparrow Courier (default): agile delta dart
    drawThrusterPlume(-10, -2.5, 1.4, plumeLen * 0.9);
    drawThrusterPlume(-10, 2.5, 1.4, plumeLen * 0.9);

    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#07090E';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(2, 3.5);
    ctx.lineTo(-8, 10);
    ctx.lineTo(-10, 8.2);
    ctx.lineTo(-7.5, 3.2);
    ctx.lineTo(-10, 0);
    ctx.lineTo(-7.5, -3.2);
    ctx.lineTo(-10, -8.2);
    ctx.lineTo(-8, -10);
    ctx.lineTo(2, -3.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Amber chevron trim
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(-5.5, -6.5);
    ctx.moveTo(6, 0);
    ctx.lineTo(-5.5, 6.5);
    ctx.stroke();

    // Cyan cockpit canopy
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.ellipse(5, 0, 3, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
