import { BAG_EXTRAS, mixBagColor } from '../../domain/customization';
import type { BagDecoration, CosmeticBagTheme } from '../../domain/customization';
import { CELL, face } from './itemArt';

export interface BagColors { light: string; dark: string; rim: string; handle: string; inside: string; lip: string; cell: string; print: string; stripes?: string }

const KRAFT: BagColors = { light: '#f3b566', dark: '#dd8f3c', rim: '#ffd08a', handle: '#a9652a', inside: '#9a5a26', lip: '#7d4419', cell: '#b87238', print: '#5b3108' };

/** Colours from the style and paint chosen in Bag Studio. The inside stays warm so items are easy to see. */
export function bagColors(theme: CosmeticBagTheme, decoration: BagDecoration): BagColors {
  const paint = decoration.customColor ?? (decoration.color === 'ocean' || decoration.color === 'rose' ? BAG_EXTRAS[decoration.color].swatch : undefined);
  if (paint) {
    const bright = [1, 3, 5].reduce((sum, at, i) => sum + parseInt(paint.slice(at, at + 2), 16) * [0.3, 0.59, 0.11][i], 0) > 150;
    return { ...KRAFT, light: mixBagColor(paint, 255, 0.22), dark: paint, rim: mixBagColor(paint, 255, 0.5), handle: mixBagColor(paint, 0, 0.35), print: bright ? '#33240f' : '#ffffff' };
  }
  if (theme === 'bakery_stripe') return { ...KRAFT, light: '#ffe9d2', dark: '#f6cfa8', rim: '#fff6ea', handle: '#b93a36', print: '#8c2320', stripes: '#ef7b6d' };
  if (theme === 'market_olive') return { ...KRAFT, light: '#a9c46c', dark: '#7f9f45', rim: '#d3e3a4', handle: '#4f6b2a', print: '#26390f' };
  return KRAFT;
}

const gradient = (c: BagColors) => `<defs><linearGradient id="bag" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.light}"/><stop offset="1" stop-color="${c.dark}"/></linearGradient></defs>`;

/** The open bag seen from the front. Its top left cell is at 0, 0. */
export function openBag(c: BagColors, cols: number, rows: number, ripped: boolean): string {
  const w = cols * CELL, h = rows * CELL, mid = w / 2, r = Math.min(55, w * 0.3);
  let cells = '';
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) cells += `<rect x="${col * CELL + 2}" y="${row * CELL + 2}" width="58" height="58" rx="10"/>`;
  return `${gradient(c)}<path d="M${mid - r} -14v-16a${r} 32 0 0 1 ${2 * r} 0v16" fill="none" stroke="${c.handle}" stroke-width="11"/>
<path d="M-22 -18h${w + 44}l-7 ${h + 20}h${-w - 30}Z" fill="url(#bag)"/><path d="M-8 -9h${w + 16}v${h + 9}h${-w - 16}Z" fill="${c.inside}"/><path d="M-8 -9h${w + 16}v11h${-w - 16}Z" fill="${c.lip}"/>
<g fill="${c.cell}">${cells}</g>${ripped
    ? `<path d="M-10 ${h}l${w * 0.3} 34M${w + 10} ${h}l${-w * 0.3} 34" stroke="${c.dark}" stroke-width="14" stroke-linecap="round"/>`
    : `<path d="M-11 ${h - 2}h${w + 22}v10a8 8 0 0 1 -8 8H-3a8 8 0 0 1 -8 -8Z" fill="${c.dark}"/>`}`;
}

/** The packed bag with a face, in a 160 x 160 box. */
export function closedBag(c: BagColors, decoration: BagDecoration): string {
  const stripes = decoration.pattern === 'stripes' ? '#ffffff' : c.stripes;
  const print = stripes ? `<g fill="${stripes}" opacity="0.55">${[16, 46, 76, 106, 132].map((x) => `<rect x="${x}" y="18" width="12" height="137"/>`).join('')}</g>`
    : decoration.pattern === 'dots' ? `<g fill="#fff" opacity="0.6">${[[24, 40], [62, 34], [100, 40], [136, 34], [18, 78], [142, 78], [26, 118], [134, 118], [56, 144], [104, 144]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5"/>`).join('')}</g>` : '';
  return `${gradient(c)}<path d="M0 0h160l-8 146a12 12 0 0 1 -12 11H20a12 12 0 0 1 -12 -11Z" fill="url(#bag)"/>${print}
<path d="M0 0l13 13 13-13 14 13 13-13 13 13 14-13 13 13 14-13 13 13 13-13 14 13 13-13v18l-2 6H2l-2-6Z" fill="${c.rim}"/>
<path d="M50 52v-10a30 24 0 0 1 60 0v10" fill="none" stroke="${c.handle}" stroke-width="9" stroke-linecap="round"/>${face('happy', 80, 84, 1.7)}`;
}
