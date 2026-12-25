import type { View } from 'react-native';

import { CARD_H, CARD_W, SHARE_PALETTES, cardLayout, type BooksCardData } from '@/lib/booksShare';

export type ShareBooksImagesInput = {
  /** What every picture says (the web draws them on a canvas). */
  cards: BooksCardData[];
  /** The off-screen cards captured on phones; the web does not use them. */
  cardRefs: React.RefObject<View | null>[];
  message: string;
  dialogTitle: string;
};

/** Files can be saved on the web (a download per picture). */
export const canSaveBooksImages = true;

const BINDING_COLORS = ['#1F5C4A', '#7A2635', '#2B3A67', '#8A4B1F', '#3E3A5E', '#2F5D62', '#5B4A2E', '#4A4F57'];

function bindingColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  return BINDING_COLORS[hash % BINDING_COLORS.length];
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** A cover picture, or null when its host does not allow it to be used (the card then draws the title instead). */
function loadCover(url: string | null): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const image = new window.Image();
    image.crossOrigin = 'anonymous';
    const timer = setTimeout(() => resolve(null), 8000);
    image.onload = () => {
      clearTimeout(timer);
      resolve(image);
    };
    image.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    image.src = url;
  });
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth || !line) line = next;
    else {
      lines.push(line);
      line = word;
    }
    if (lines.length === maxLines) break;
  }
  if (line && lines.length < maxLines) lines.push(line);
  return lines;
}

/** Draws one picture (the same design as BooksShareCard.tsx) as a 1080 × 1920 PNG. */
export async function drawBooksCard(card: BooksCardData): Promise<Blob | null> {
  const scale = 1080 / CARD_W;
  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = CARD_H * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(scale, scale);
  const font = (weight: number, size: number) => `${weight} ${size}px Inter, system-ui, -apple-system, 'Segoe UI', sans-serif`;
  const palette = SHARE_PALETTES[card.style];
  const layout = cardLayout(card.per);

  ctx.fillStyle = palette.background;
  ctx.fillRect(0, 0, CARD_W, CARD_H);
  const circle = (cx: number, cy: number, r: number, color: string, alpha: number) => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  };
  circle(CARD_W + 90 - 130, -100 + 130, 130, palette.circleA.color, palette.circleA.opacity);
  circle(-100 + 130, CARD_H + 110 - 130, 130, palette.circleB.color, palette.circleB.opacity);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = palette.kicker;
  ctx.font = font(800, 11);
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '2.6px';
  ctx.fillText(card.kicker, 22, 40);
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = '0px';

  // The title shrinks until it fits on one line.
  let size = 28;
  ctx.font = font(800, size);
  while (size > 17 && ctx.measureText(card.title).width > CARD_W - 44) {
    size -= 1;
    ctx.font = font(800, size);
  }
  ctx.fillStyle = palette.text;
  ctx.fillText(card.title, 22, 72);
  ctx.globalAlpha = 0.85;
  ctx.font = font(600, 13);
  ctx.fillText(card.subtitle, 22, 96, CARD_W - 44);
  ctx.globalAlpha = 1;

  const covers = await Promise.all(card.books.map((book) => loadCover(book.coverUrl)));
  for (let row = 0; row < layout.rows; row += 1) {
    const rowBooks = card.books.slice(row * layout.cols, (row + 1) * layout.cols);
    if (rowBooks.length === 0) continue;
    const y = layout.top + row * layout.stepY;
    ctx.fillStyle = palette.plank;
    ctx.fillRect(0, y + layout.coverH, CARD_W, 6);
    rowBooks.forEach((book, col) => {
      const x = layout.left + col * layout.stepX;
      const image = covers[row * layout.cols + col];
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.35)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 3;
      roundRect(ctx, x, y, layout.coverW, layout.coverH, 3);
      ctx.fillStyle = bindingColor(book.title);
      ctx.fill();
      ctx.restore();
      ctx.save();
      roundRect(ctx, x, y, layout.coverW, layout.coverH, 3);
      ctx.clip();
      if (image) {
        ctx.drawImage(image, x, y, layout.coverW, layout.coverH);
      } else {
        ctx.fillStyle = '#FFFDF8';
        ctx.font = font(700, layout.coverW > 80 ? 11 : 9);
        wrapLines(ctx, book.title, layout.coverW - 14, 4).forEach((line, i) => ctx.fillText(line, x + 7, y + 34 + i * (layout.coverW > 80 ? 13 : 11)));
      }
      ctx.restore();
      ctx.fillStyle = '#1F7A5C';
      ctx.beginPath();
      ctx.arc(x + layout.coverW - 11, y + 11, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(x + layout.coverW - 14, y + 11);
      ctx.lineTo(x + layout.coverW - 11.5, y + 13.5);
      ctx.lineTo(x + layout.coverW - 8, y + 8.5);
      ctx.stroke();
    });
  }

  ctx.fillStyle = palette.text;
  ctx.globalAlpha = 0.9;
  ctx.font = font(700, 11);
  ctx.textAlign = 'left';
  ctx.fillText(card.page, 22, CARD_H - 22);
  ctx.font = font(800, 11);
  ctx.textAlign = 'right';
  ctx.fillText(card.url, CARD_W - 22, CARD_H - 22);
  ctx.globalAlpha = 1;

  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/png'));
}

async function drawAll(cards: BooksCardData[]): Promise<File[]> {
  const files: File[] = [];
  for (let i = 0; i < cards.length; i += 1) {
    const blob = await drawBooksCard(cards[i]);
    if (blob) files.push(new File([blob], `shelfiee-books-${i + 1}.png`, { type: 'image/png' }));
  }
  return files;
}

function download(files: File[]) {
  files.forEach((file, index) => {
    setTimeout(() => {
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }, index * 350);
  });
}

/** Shares all pictures as files where the browser allows it (phones), otherwise downloads them. */
export async function shareBooksImages(input: ShareBooksImagesInput): Promise<boolean> {
  const files = await drawAll(input.cards);
  if (files.length === 0) return false;
  const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
  try {
    if (nav.share && nav.canShare?.({ files })) {
      await nav.share({ files, text: input.message, title: input.dialogTitle });
      return true;
    }
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') return false;
  }
  download(files);
  return true;
}

/** Downloads every picture. */
export async function saveBooksImages(cards: BooksCardData[]): Promise<boolean> {
  const files = await drawAll(cards);
  if (files.length === 0) return false;
  download(files);
  return true;
}
