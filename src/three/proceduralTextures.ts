import * as THREE from 'three';

/**
 * Procedural CanvasTexture generators (100% zero-404, calibrated SRGBColorSpace for color maps
 * and linear NoColorSpace for bump/roughness maps).
 */

export function createWoodGrainTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Rich Dark Walnut base (#281611 / warm polished mahogany undertones)
  ctx.fillStyle = '#2B1712';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    const wave = Math.sin(y * 0.042) * 9 + Math.cos(y * 0.014) * 16;
    const tone = Math.sin((y + wave) * 0.11) * 0.5 + 0.5;
    const r = Math.round(34 + tone * 38);
    const g = Math.round(18 + tone * 21);
    const b = Math.round(13 + tone * 14);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, y, size, 2);

    const grey = Math.round(98 + tone * 62);
    bCtx.fillStyle = `rgb(${grey},${grey},${grey})`;
    bCtx.fillRect(0, y, size, 2);
  }

  ctx.strokeStyle = 'rgba(14, 7, 5, 0.36)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 44; i++) {
    const y = (i / 44) * size;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(
      size * 0.33,
      y + Math.sin(i) * 7,
      size * 0.66,
      y - Math.cos(i) * 7,
      size,
      y
    );
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 1);
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 1);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/** Rich Deep Burgundy (#4D1A26) & Dark Walnut (#1B0F12) detective office paneling (Environment 1) */
export function createBurgundyWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#220E13');
  grad.addColorStop(0.42, '#4E1C28');
  grad.addColorStop(0.78, '#38141D');
  grad.addColorStop(1, '#1A0D10');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle antique brass pinstripe & deep wainscoting panel grooves
  ctx.fillStyle = 'rgba(208, 162, 92, 0.08)';
  for (let x = 0; x < size; x += 48) {
    ctx.fillRect(x, 0, 1.5, size);
  }
  ctx.fillStyle = 'rgba(12, 5, 7, 0.42)';
  for (let x = 24; x < size; x += 48) {
    ctx.fillRect(x, 0, 2.5, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Intimate Dark Espresso (#170F0E) & Vintage Burgundy (#4A1A26) writing wall (Environment 5A Letter) */
export function createEspressoWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#160E0D');
  grad.addColorStop(0.5, '#2A1517');
  grad.addColorStop(1, '#120B0A');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(206, 162, 96, 0.045)';
  for (let x = 0; x < size; x += 64) {
    ctx.fillRect(x, 0, 1.5, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Theatre Black (#120D14) & Rich Velvet Burgundy (#5E1B32) pleated curtains (Environment 5B Finale) */
export function createCabernetVelvetWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#140E16';
  ctx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 2) {
    const fold = Math.sin((x / size) * Math.PI * 16) * 0.5 + 0.5;
    const r = Math.round(22 + fold * 86);
    const g = Math.round(8 + fold * 22);
    const b = Math.round(16 + fold * 36);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x, 0, 2, size);
  }

  const vig = ctx.createLinearGradient(0, 0, 0, size);
  vig.addColorStop(0, 'rgba(18, 12, 20, 0.72)');
  vig.addColorStop(0.5, 'rgba(18, 12, 20, 0.08)');
  vig.addColorStop(1, 'rgba(18, 12, 20, 0.84)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/** Dreamy Pastel Gift World Sky Dome with rich painterly color bands */
export function createSunsetSkyTexture(): THREE.CanvasTexture {
  const w = 64;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#9E8ED4'); // Rich Lavender zenith
  grad.addColorStop(0.32, '#CBA6CE'); // Lilac rose
  grad.addColorStop(0.58, '#E4A8BE'); // Powder Pink
  grad.addColorStop(0.82, '#F0B790'); // Warm Soft Peach
  grad.addColorStop(1.0, '#FCE4C4'); // Warm Cream horizon
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface LiveTypewriterPaperController {
  texture: THREE.CanvasTexture;
  draw: (opts: {
    organisationName: string;
    caseNumber: string;
    recipientName: string;
    sentenceIndex: number;
    totalSentences: number;
    visibleText: string;
    textOpacity: number;
    isTyping: boolean;
    stamped: boolean;
  }) => void;
}

/**
 * Live 3D Typewriter Paper CanvasTexture for Environment 1.
 * Renders the sequential sentences character-by-character directly on the paper sheet
 * fed through the physical 3D typewriter roller, plus the distressed Vintage Red APPROVED stamp.
 */
export function createLiveTypewriterPaper(maxAnisotropy: number): LiveTypewriterPaperController {
  const w = 768;
  const h = 960;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;

  const wrapLines = (text: string, maxWidth: number): string[] => {
    const words = text.split(' ');
    const lines: string[] = [];
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
    return lines;
  };

  const draw: LiveTypewriterPaperController['draw'] = ({
    organisationName,
    caseNumber,
    recipientName,
    sentenceIndex,
    totalSentences,
    visibleText,
    textOpacity,
    isTyping,
    stamped,
  }) => {
    // Warm Paper Cream (#F1E6D2 -> #E2D2B6) archival gradient with thick ink readability
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#F3E9D7');
    grad.addColorStop(0.55, '#EADCC4');
    grad.addColorStop(1, '#DFCEA9');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Crisp dark walnut & antique brass double border
    ctx.strokeStyle = 'rgba(33, 22, 20, 0.34)';
    ctx.lineWidth = 3;
    ctx.strokeRect(36, 36, w - 72, h - 72);

    ctx.strokeStyle = 'rgba(155, 108, 48, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(46, 46, w - 92, h - 92);

    // Bold high-contrast header metadata
    ctx.fillStyle = '#5E1B2A';
    ctx.font = '700 22px "DM Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(organisationName.toUpperCase(), 70, 102);

    ctx.fillStyle = '#2A1E1C';
    ctx.font = '700 21px "Special Elite", "Courier New", monospace';
    ctx.fillText(
      `${caseNumber}  ·  SUBJECT: ${recipientName.toUpperCase()}`,
      70,
      142
    );

    ctx.strokeStyle = 'rgba(42, 30, 28, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(70, 166);
    ctx.lineTo(w - 70, 166);
    ctx.stroke();

    // Statement index
    ctx.fillStyle = '#6E2232';
    ctx.font = '700 18px "DM Sans", sans-serif';
    ctx.fillText(
      `FIELD ENTRY 0${Math.min(sentenceIndex + 1, totalSentences)} / 0${totalSentences}`,
      70,
      214
    );

    // Large, thick charcoal-black sequential typewriter text directly on the 3D paper
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, textOpacity));
    ctx.fillStyle = '#140E0D';
    ctx.font = '700 40px "Special Elite", "Courier New", monospace';
    const lines = wrapLines(visibleText, w - 144);
    let y = 292;
    const lineHeight = 58;
    lines.forEach((line, idx) => {
      const suffix = isTyping && idx === lines.length - 1 ? '▌' : '';
      ctx.fillText(`${line}${suffix}`, 72, y);
      y += lineHeight;
    });
    if (lines.length === 0 && isTyping) {
      ctx.fillText('▌', 72, y);
    }
    ctx.restore();

    // Rich, bold Vintage Red (#9E221F) rubber APPROVED stamp imprint
    if (stamped) {
      ctx.save();
      ctx.translate(w * 0.54, h * 0.72);
      ctx.rotate(-0.12);

      ctx.strokeStyle = '#9E221F';
      ctx.lineWidth = 8.5;
      ctx.strokeRect(-186, -58, 372, 116);

      ctx.strokeStyle = 'rgba(158, 34, 31, 0.75)';
      ctx.lineWidth = 3;
      ctx.strokeRect(-172, -45, 344, 90);

      ctx.fillStyle = '#9E221F';
      ctx.font = '700 58px "Special Elite", "Courier New", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('APPROVED', 0, -5);

      ctx.font = '700 16px "DM Sans", sans-serif';
      ctx.fillText('FOR IMMEDIATE CELEBRATION', 0, 32);

      // Subtle authentic ink pad texture speckles
      ctx.fillStyle = '#EADCC4';
      for (let i = 0; i < 24; i++) {
        const sx = ((i * 73) % 330) - 165;
        const sy = ((i * 31) % 88) - 44;
        ctx.fillRect(sx, sy, 2.5, 2);
      }

      ctx.restore();
    }

    texture.needsUpdate = true;
  };

  return { texture, draw };
}

export function createArchivalPaperTexture(
  heading: string,
  subline: string,
  bodyLines: string[],
  stampText: string | null,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 512;
  const h = 640;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#F2EBDD');
  grad.addColorStop(1, '#E4D8C2');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(69, 58, 50, 0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, w - 48, h - 48);

  ctx.fillStyle = '#A76D57';
  ctx.font = 'bold 15px "DM Sans", sans-serif';
  ctx.fillText(heading.toUpperCase(), 44, 68);

  ctx.fillStyle = '#777763';
  ctx.font = '13px "Courier New", monospace';
  ctx.fillText(subline, 44, 96);

  ctx.strokeStyle = 'rgba(69, 58, 50, 0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(44, 114);
  ctx.lineTo(w - 44, 114);
  ctx.stroke();

  ctx.fillStyle = '#453A32';
  ctx.font = '18px "Courier New", monospace';
  let y = 158;
  bodyLines.forEach((line) => {
    ctx.fillText(line.slice(0, 38), 44, y);
    y += 32;
  });

  ctx.fillStyle = 'rgba(69, 58, 50, 0.12)';
  for (let i = 0; i < 6; i++) {
    const ly = y + 12 + i * 28;
    if (ly < h - 110) {
      ctx.fillRect(44, ly, w - 100 - (i % 3) * 44, 3);
    }
  }

  if (stampText) {
    ctx.save();
    ctx.translate(w - 155, h - 120);
    ctx.rotate(-0.16);
    ctx.strokeStyle = '#A34F46';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(-92, -24, 184, 48);
    ctx.fillStyle = '#A34F46';
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(stampText, 0, 5);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createSoftGlowTexture(
  innerColor = 'rgba(255, 240, 200, 1)',
  midColor = 'rgba(215, 190, 136, 0.42)',
  outerColor = 'rgba(215, 190, 136, 0)'
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.35, midColor);
  grad.addColorStop(1, outerColor);

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createNebulaCloudTexture(
  primaryRgba: string,
  secondaryRgba: string
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const centers = [
    { x: 128, y: 128, r: 122, color: primaryRgba },
    { x: 96, y: 108, r: 86, color: secondaryRgba },
    { x: 162, y: 148, r: 80, color: primaryRgba },
  ];

  centers.forEach(({ x, y, r, color }) => {
    const grad = ctx.createRadialGradient(x, y, 4, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(0.55, color.replace(/[\d.]+\)$/, '0.12)'));
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createFrostingBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 3) {
    const v = Math.round(114 + Math.sin(y * 0.25) * 20);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, size, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;

  const grad = ctx.createRadialGradient(half, half, 4, half, half, half);
  grad.addColorStop(0, 'rgba(12, 9, 8, 0.55)');
  grad.addColorStop(0.5, 'rgba(12, 9, 8, 0.22)');
  grad.addColorStop(1, 'rgba(12, 9, 8, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  return new THREE.CanvasTexture(canvas);
}

/**
 * Generates a 6x6 texture atlas (768x768) of crisp vintage typewriter keycap legends
 * (deep obsidian enamel face, fine hairline ivory ring, centered bold ivory character).
 */
export function createTypewriterKeycapAtlas(
  chars: readonly string[],
  maxAnisotropy: number
): THREE.CanvasTexture {
  const cols = 6;
  const cell = 128;
  const size = cols * cell;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#171314';
  ctx.fillRect(0, 0, size, size);

  chars.slice(0, cols * cols).forEach((ch, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const cx = col * cell + cell / 2;
    const cy = row * cell + cell / 2;

    // Subtle radial enamel sheen
    const grad = ctx.createRadialGradient(cx - 12, cy - 14, 4, cx, cy, cell * 0.48);
    grad.addColorStop(0, '#2B2526');
    grad.addColorStop(0.55, '#191416');
    grad.addColorStop(1, '#0F0C0D');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.48, 0, Math.PI * 2);
    ctx.fill();

    // Fine hairline warm ivory inner ring
    ctx.strokeStyle = 'rgba(244, 232, 206, 0.52)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(cx, cy, cell * 0.39, 0, Math.PI * 2);
    ctx.stroke();

    // Bold vintage typewriter character
    ctx.fillStyle = '#FAF2E1';
    ctx.font = '700 54px "Special Elite", "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, cx, cy + 4);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Rich Nocturnal Peacock-Teal (#08161D -> #112C36) & Warm Amber Gallery Glow
 * dome backdrop for Environment 2 — Evidence Archive (Memory Darkroom Vault).
 */
export function createNostalgicArchiveBackdropTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#050E14');
  grad.addColorStop(0.24, '#091A23');
  grad.addColorStop(0.46, '#12313D');
  grad.addColorStop(0.64, '#1B363C');
  grad.addColorStop(0.78, '#232022');
  grad.addColorStop(0.92, '#10141A');
  grad.addColorStop(1.0, '#060B10');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical gallery wall ribbing / architectural depth
  ctx.strokeStyle = 'rgba(214, 176, 122, 0.045)';
  ctx.lineWidth = 2;
  for (let x = 0; x < w; x += 24) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  // Warm amber exhibition wall-wash pools along the horizon
  const pools: Array<[number, number, number, string]> = [
    [w * 0.25, h * 0.48, h * 0.28, 'rgba(218, 166, 102, 0.16)'],
    [w * 0.5, h * 0.45, h * 0.34, 'rgba(232, 184, 118, 0.20)'],
    [w * 0.78, h * 0.49, h * 0.26, 'rgba(182, 122, 92, 0.14)'],
  ];
  for (const [cx, cy, r, color] of pools) {
    const glow = ctx.createRadialGradient(cx, cy, 6, cx, cy, r);
    glow.addColorStop(0, color);
    glow.addColorStop(0.55, 'rgba(22, 54, 66, 0.08)');
    glow.addColorStop(1, 'rgba(6, 14, 20, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Polished dark slate-teal & inlaid brass-seam gallery floor texture for Environment 2.
 */
export function createArchiveGalleryFloorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0B171E';
  ctx.fillRect(0, 0, size, size);

  // Subtle stone veining variations
  for (let i = 0; i < 180; i++) {
    const x = (i * 97) % size;
    const y = (i * 53) % size;
    const rw = 40 + ((i * 29) % 110);
    const rh = 18 + ((i * 17) % 54);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(24, 56, 68, 0.16)' : 'rgba(6, 12, 18, 0.22)';
    ctx.fillRect(x, y, rw, rh);
  }

  // Refined museum terrazzo / slate tile grid with subtle warm brass inlay seams
  const step = 128;
  ctx.strokeStyle = 'rgba(210, 174, 122, 0.18)';
  ctx.lineWidth = 1.5;
  for (let p = 0; p <= size; p += step) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(7, 7);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Warm cream pinned archival note texture for Environment 2 floating notes & Memory 004.
 */
export function createHandwrittenNoteTexture(
  label: string,
  lines: string[],
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 384;
  const h = 448;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#F5ECE0');
  grad.addColorStop(1, '#E6D6BE');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle ruled lines
  ctx.strokeStyle = 'rgba(118, 90, 85, 0.22)';
  ctx.lineWidth = 1.2;
  for (let y = 96; y < h - 36; y += 36) {
    ctx.beginPath();
    ctx.moveTo(28, y);
    ctx.lineTo(w - 28, y);
    ctx.stroke();
  }

  // Warm terracotta margin rule
  ctx.strokeStyle = 'rgba(167, 125, 104, 0.38)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(52, 24);
  ctx.lineTo(52, h - 24);
  ctx.stroke();

  ctx.fillStyle = '#765A55';
  ctx.font = '700 15px "DM Sans", sans-serif';
  ctx.fillText(label.toUpperCase(), 66, 56);

  ctx.fillStyle = '#2B2320';
  ctx.font = 'italic 22px "Playfair Display", Georgia, serif';
  let y = 124;
  lines.slice(0, 7).forEach((line) => {
    ctx.fillText(line.slice(0, 26), 66, y);
    y += 36;
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Tactile celestial patina texture for Chapter 3 Observatory bodies.
 * Produces rich banded mineral/astronomical surface variation so orbs read as
 * realistic sculpted celestial instruments rather than flat glowing spheres.
 */
export function createCelestialSurfaceTexture(
  primaryHex: string,
  accentHex: string,
  styleIndex: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#142038');
  grad.addColorStop(0.28, primaryHex);
  grad.addColorStop(0.55, accentHex);
  grad.addColorStop(0.82, primaryHex);
  grad.addColorStop(1, '#101A30');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle planetary bands & metallic patina striations
  for (let i = 0; i < 28; i++) {
    const y = (i / 28) * h;
    const wave = Math.sin(i * 0.8 + styleIndex * 1.4) * 14;
    ctx.strokeStyle =
      i % 3 === 0 ? 'rgba(215, 190, 136, 0.24)' : 'rgba(16, 26, 48, 0.22)';
    ctx.lineWidth = 2 + (i % 4);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(w * 0.33, y + wave, w * 0.66, y - wave, w, y);
    ctx.stroke();
  }

  // Fine engraved celestial latitude/longitude markings
  ctx.strokeStyle = 'rgba(215, 190, 136, 0.16)';
  ctx.lineWidth = 1;
  for (let x = 0; x < w; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Twilight Garden of Possibilities sky dome for Environment 4:
 * Midnight Plum #28213F -> Royal Violet #49365D -> Dusty Mauve #76547D ->
 * Warm Coral #D58F91 -> Champagne #E8B978 horizon glow.
 */
export function createTwilightGardenSkyTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#1D1730'); // Deep twilight zenith
  grad.addColorStop(0.24, '#28213F'); // Midnight Plum
  grad.addColorStop(0.46, '#49365D'); // Royal Violet
  grad.addColorStop(0.64, '#76547D'); // Dusty Mauve
  grad.addColorStop(0.79, '#B87686'); // Warm Coral Dusk
  grad.addColorStop(0.91, '#D58F91'); // Soft Coral Horizon
  grad.addColorStop(1.0, '#E8B978'); // Champagne Glow
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle twilight stars in the upper Midnight Plum & Royal Violet sky
  for (let i = 0; i < 65; i++) {
    const sx = ((i * 97 + 19) % w);
    const sy = ((i * 53 + 11) % Math.floor(h * 0.45));
    const r = i % 5 === 0 ? 1.5 : 0.9;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(244, 220, 193, 0.72)' : 'rgba(232, 185, 120, 0.55)';
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Golden Hour Revelation sky dome for Environment 5A — Personal Letter:
 * Deep Plum #382A40 -> Rose Gold #C98D83 -> Sunset Peach #E9A58E ->
 * Honey Amber #D6A45E -> Champagne #F5DFC0.
 */
export function createGoldenHourSkyTexture(): THREE.CanvasTexture {
  const w = 256;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#382A40'); // Deep Plum zenith
  grad.addColorStop(0.24, '#6B4358'); // Dusk Plum-Rose
  grad.addColorStop(0.46, '#C98D83'); // Rose Gold
  grad.addColorStop(0.66, '#E9A58E'); // Sunset Peach
  grad.addColorStop(0.84, '#D6A45E'); // Honey Amber
  grad.addColorStop(1.0, '#F5DFC0'); // Warm Champagne horizon
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Dreamy low golden sun halo
  const sunGlow = ctx.createRadialGradient(w * 0.5, h * 0.72, 6, w * 0.5, h * 0.72, h * 0.32);
  sunGlow.addColorStop(0, 'rgba(255, 244, 222, 0.55)');
  sunGlow.addColorStop(0.45, 'rgba(233, 165, 142, 0.24)');
  sunGlow.addColorStop(1, 'rgba(56, 42, 64, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Physical unfolding Peach Cream wish paper texture for Chapter 4 gifts.
 */
export function createWishPaperTexture(
  numberLabel: string,
  title: string,
  wishText: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const w = 512;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, '#FBF0E2');
  grad.addColorStop(0.5, '#F4DCC1');
  grad.addColorStop(1, '#EAD0B0');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Horizontal fold crease shadow across center
  const crease = ctx.createLinearGradient(0, h * 0.47, 0, h * 0.53);
  crease.addColorStop(0, 'rgba(73, 54, 93, 0)');
  crease.addColorStop(0.5, 'rgba(73, 54, 93, 0.14)');
  crease.addColorStop(1, 'rgba(73, 54, 93, 0)');
  ctx.fillStyle = crease;
  ctx.fillRect(0, h * 0.47, w, h * 0.06);

  ctx.strokeStyle = 'rgba(214, 164, 94, 0.55)';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  ctx.fillStyle = '#76547D';
  ctx.font = '700 15px "DM Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`WISH ${numberLabel}`, w / 2, 62);

  ctx.fillStyle = '#28213F';
  ctx.font = '600 30px "Playfair Display", Georgia, serif';
  ctx.fillText(title, w / 2, 112);

  ctx.fillStyle = '#49365D';
  ctx.font = '20px "Playfair Display", Georgia, serif';
  const words = wishText.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width > w - 96 && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) lines.push(current);

  let y = 178;
  lines.slice(0, 5).forEach((line) => {
    ctx.fillText(line, w / 2, y);
    y += 32;
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Pebbled oxblood-burgundy desk blotter leather with subtle recessed gold-thread perimeter stitching.
 */
export function createLeatherTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  // Rich oxblood leather base with subtle worn sheen center
  const baseGrad = ctx.createRadialGradient(size * 0.5, size * 0.48, 24, size * 0.5, size * 0.5, size * 0.7);
  baseGrad.addColorStop(0, '#5A1B27');
  baseGrad.addColorStop(0.65, '#42121C');
  baseGrad.addColorStop(1, '#2D0B12');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  bCtx.fillStyle = '#7C7C7C';
  bCtx.fillRect(0, 0, size, size);

  // Fine organic leather pebble grain
  for (let i = 0; i < 4200; i++) {
    const x = ((i * 197 + (i % 13) * 31) % size);
    const y = ((i * 353 + (i % 17) * 23) % size);
    const r = 1.1 + (i % 3) * 0.55;
    const bright = i % 2 === 0;
    ctx.fillStyle = bright ? 'rgba(116, 40, 56, 0.16)' : 'rgba(20, 6, 10, 0.22)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bv = bright ? 156 : 94;
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.beginPath();
    bCtx.arc(x, y, r, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Subtle recessed double border tooling + fine gold stitch dashes
  ctx.strokeStyle = 'rgba(22, 6, 10, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 18, size - 36, size - 36);

  ctx.strokeStyle = 'rgba(212, 172, 104, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([7, 6]);
  ctx.strokeRect(24, 24, size - 48, size - 48);
  ctx.setLineDash([]);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/**
 * Natural veined marble / warm travertine texture + subtle polished mineral bump map.
 */
export function createMarbleVeinedTexture(
  maxAnisotropy: number,
  baseHex = '#EDE3D3',
  veinHex = '#C2B19B',
  accentHex = '#9E8B74'
): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#848484';
  bCtx.fillRect(0, 0, size, size);

  // Soft cloudy mineral washes
  for (let i = 0; i < 24; i++) {
    const cx = (i * 113 + 37) % size;
    const cy = (i * 79 + 61) % size;
    const r = 68 + (i % 5) * 28;
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    grad.addColorStop(0, i % 2 === 0 ? 'rgba(255, 252, 245, 0.22)' : 'rgba(138, 120, 98, 0.11)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }

  // Organic meandering mineral veins
  for (let v = 0; v < 16; v++) {
    const startY = (v / 16) * size;
    ctx.strokeStyle = v % 3 === 0 ? accentHex : veinHex;
    ctx.globalAlpha = v % 3 === 0 ? 0.28 : 0.22;
    ctx.lineWidth = v % 4 === 0 ? 2.6 : 1.1;
    ctx.beginPath();
    ctx.moveTo(0, startY);

    bCtx.strokeStyle = 'rgb(112,112,112)';
    bCtx.lineWidth = ctx.lineWidth;
    bCtx.beginPath();
    bCtx.moveTo(0, startY);

    for (let x = 24; x <= size; x += 24) {
      const y =
        startY +
        Math.sin(x * 0.015 + v * 1.3) * 26 +
        Math.cos(x * 0.042 + v * 0.7) * 9;
      ctx.lineTo(x, y);
      bCtx.lineTo(x, y);
    }
    ctx.stroke();
    bCtx.stroke();
  }
  ctx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/**
 * Sculpted mossy twilight garden stone texture + bump map for Chapter 4 islands & pedestals.
 */
export function createGardenStoneTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = '#3B3151';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#7E7E7E';
  bCtx.fillRect(0, 0, size, size);

  // Subtle carved limestone mottling & soft twilight lichen patches
  for (let i = 0; i < 650; i++) {
    const x = (i * 139 + (i % 11) * 19) % size;
    const y = (i * 227 + (i % 7) * 29) % size;
    const r = 4 + (i % 14);
    const kind = i % 5;
    if (kind === 0) ctx.fillStyle = 'rgba(116, 94, 134, 0.16)';
    else if (kind === 1) ctx.fillStyle = 'rgba(42, 32, 62, 0.24)';
    else if (kind === 2) ctx.fillStyle = 'rgba(84, 108, 92, 0.13)'; // twilight sage moss
    else ctx.fillStyle = 'rgba(162, 132, 152, 0.10)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    const bv = kind === 1 ? 94 : kind === 0 ? 158 : 132;
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.beginPath();
    bCtx.arc(x, y, r * 0.85, 0, Math.PI * 2);
    bCtx.fill();
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

/**
 * Fine tactile cotton rag paper bump map for matte photo borders, typewriter sheets, and envelopes.
 */
export function createArchivalMattePaperTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 2400; i++) {
    const x = (i * 173 + (i % 19) * 13) % size;
    const y = (i * 97 + (i % 23) * 11) % size;
    const v = i % 2 === 0 ? 148 : 108;
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, y, (i % 3) + 1, 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Matching vertical pleated bump map for Cabernet velvet theatre curtains in Environment 5B.
 */
export function createVelvetFoldBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  for (let x = 0; x < size; x += 2) {
    const fold = Math.sin((x / size) * Math.PI * 16) * 0.5 + 0.5;
    const v = Math.round(64 + fold * 136);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, 0, 2, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 1);
  tex.anisotropy = maxAnisotropy;
  return tex;
}


