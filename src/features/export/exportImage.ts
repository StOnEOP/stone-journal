import { toCanvas } from 'html-to-image';

/** Elements marked with this attribute (buttons, editing links) are left out of exported images. */
export const CAPTURE_HIDE = 'data-capture-hide';

const BG = '#000000';
const FG = '#f2f2f2';
const FG3 = '#737373';
const RULE = '#3a3a3a';
const FONT = '"Helvetica Neue", Helvetica, Arial, sans-serif';

/**
 * Render DOM sections into one PNG: a title line, then each section stacked
 * with even spacing, on black. Canvas content (the growth chart) is included.
 */
export async function captureSections(
  nodes: HTMLElement[],
  opts: { title: string; subtitle: string; pixelRatio?: number },
): Promise<string> {
  const ratio = opts.pixelRatio ?? 2;
  const filter = (n: HTMLElement) => !(n instanceof Element && n.hasAttribute(CAPTURE_HIDE));

  const shots: HTMLCanvasElement[] = [];
  for (const node of nodes) {
    shots.push(await toCanvas(node, { pixelRatio: ratio, backgroundColor: BG, filter, cacheBust: true }));
  }

  const pad = 40 * ratio;
  const gap = 40 * ratio;
  const header = 56 * ratio;
  const width = Math.max(...shots.map((c) => c.width)) + pad * 2;
  const height = pad + header + shots.reduce((h, c) => h + c.height, 0) + gap * (shots.length - 1) + pad;

  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const ctx = out.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available in this browser');
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, width, height);

  // Title line: name left, date right, then a rule.
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = FG;
  ctx.font = `700 ${18 * ratio}px ${FONT}`;
  ctx.fillText(opts.title, pad, pad + 20 * ratio);
  ctx.fillStyle = FG3;
  ctx.font = `400 ${13 * ratio}px ${FONT}`;
  const sub = opts.subtitle;
  ctx.fillText(sub, width - pad - ctx.measureText(sub).width, pad + 20 * ratio);
  ctx.fillStyle = RULE;
  ctx.fillRect(pad, pad + 36 * ratio, width - pad * 2, Math.max(1, ratio));

  let y = pad + header;
  for (const c of shots) {
    ctx.drawImage(c, pad, y);
    y += c.height + gap;
  }
  return out.toDataURL('image/png');
}

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}
