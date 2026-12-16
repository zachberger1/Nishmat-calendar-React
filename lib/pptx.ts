'use client';
/**
 * Turns a PowerPoint (.pptx / .ppsx) file into one JPEG per slide, in the browser.
 * Draws backgrounds, pictures, shapes, text and tables from the slide, its layout and its master.
 * Not a full PowerPoint engine: charts, SmartArt, effects and animations are skipped.
 */
import JSZip from 'jszip';

const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const OUT_W = 1920;

export interface PptxSlideImage {
  blob: Blob;
  title: string;
}
type Rels = Record<string, string>; // rId -> zip path
type Theme = Record<string, string>; // scheme name -> #rrggbb
interface Part {
  doc: Document;
  rels: Rels;
}
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
  rot: number;
  flipH: boolean;
  flipV: boolean;
}
interface Ctx {
  zip: JSZip;
  c: CanvasRenderingContext2D;
  theme: Theme;
  sx: number;
  sy: number;
  font: string;
  images: Map<string, ImageBitmap | null>;
  titleSz: number;
  bodySz: number;
  otherSz: number;
  titles: string[];
}

const parse = (xml: string) => new DOMParser().parseFromString(xml, 'application/xml');
const kids = (el: Element | null | undefined, name: string) => (el ? Array.from(el.children).filter((k) => k.localName === name) : []);
const kid = (el: Element | null | undefined, name: string) => kids(el, name)[0] || null;
const find = (el: Element | Document | null | undefined, name: string) => (el ? (el.getElementsByTagNameNS('*', name)[0] as Element | undefined) || null : null);
const num = (el: Element | null, a: string, d = 0) => {
  const v = el?.getAttribute(a);
  return v == null || v === '' ? d : Number(v) || d;
};
const rid = (el: Element | null, a: string) => el?.getAttributeNS(NS_R, a) || el?.getAttribute(`r:${a}`) || '';

function resolvePath(base: string, target: string) {
  if (target.startsWith('/')) return target.slice(1);
  const parts = base.split('/').slice(0, -1);
  for (const seg of target.split('/')) {
    if (seg === '..') parts.pop();
    else if (seg && seg !== '.') parts.push(seg);
  }
  return parts.join('/');
}

async function loadPart(zip: JSZip, path: string): Promise<Part | null> {
  const f = zip.file(path);
  if (!f) return null;
  const doc = parse(await f.async('string'));
  const rels: Rels = {};
  const dir = path.split('/').slice(0, -1).join('/');
  const rf = zip.file(`${dir}/_rels/${path.split('/').pop()}.rels`);
  if (rf) {
    for (const r of Array.from(parse(await rf.async('string')).getElementsByTagNameNS('*', 'Relationship'))) {
      if (r.getAttribute('TargetMode') === 'External') continue;
      rels[r.getAttribute('Id') || ''] = resolvePath(path, r.getAttribute('Target') || '');
      rels[`type:${(r.getAttribute('Type') || '').split('/').pop()}`] = rels[r.getAttribute('Id') || ''];
    }
  }
  return { doc, rels };
}

/* ---------- colours ---------- */
function hexToHsl(hex: string): [number, number, number] {
  const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}
function hslToHex(h: number, s: number, l: number) {
  const f = (n: number) => {
    const k = (n + h * 12) % 12, a = s * Math.min(l, 1 - l);
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0');
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}
function colorOf(holder: Element | null, theme: Theme): string | null {
  if (!holder) return null;
  const el = kid(holder, 'srgbClr') || kid(holder, 'schemeClr') || kid(holder, 'sysClr') || kid(holder, 'prstClr');
  if (!el) return null;
  let hex: string | null = null;
  if (el.localName === 'srgbClr') hex = `#${el.getAttribute('val')}`;
  else if (el.localName === 'sysClr') hex = `#${el.getAttribute('lastClr') || '000000'}`;
  else if (el.localName === 'prstClr') hex = el.getAttribute('val') === 'white' ? '#ffffff' : '#000000';
  else {
    const v = el.getAttribute('val') || '';
    hex = theme[{ tx1: 'dk1', bg1: 'lt1', tx2: 'dk2', bg2: 'lt2' }[v] || v] || null;
  }
  if (!hex || hex.length !== 7) return null;
  const mod = num(kid(el, 'lumMod'), 'val', 100000) / 100000, off = num(kid(el, 'lumOff'), 'val', 0) / 100000;
  if (mod !== 1 || off !== 0) {
    const [h, s, l] = hexToHsl(hex);
    hex = hslToHex(h, s, Math.max(0, Math.min(1, l * mod + off)));
  }
  return hex;
}
const fillColor = (spPr: Element | null, theme: Theme) => {
  if (!spPr || kid(spPr, 'noFill')) return null;
  const solid = kid(spPr, 'solidFill');
  if (solid) return colorOf(solid, theme);
  const grad = kid(spPr, 'gradFill');
  return grad ? colorOf(find(grad, 'gs'), theme) : null;
};
const isDark = (hex: string) => (parseInt(hex.slice(1, 3), 16) * 299 + parseInt(hex.slice(3, 5), 16) * 587 + parseInt(hex.slice(5, 7), 16) * 114) / 1000 < 130;

/* ---------- images ---------- */
async function image(ctx: Ctx, path: string | undefined) {
  if (!path) return null;
  if (ctx.images.has(path)) return ctx.images.get(path)!;
  let bmp: ImageBitmap | null = null;
  try {
    const f = ctx.zip.file(path);
    if (f && /\.(png|jpe?g|gif|bmp|webp)$/i.test(path)) bmp = await createImageBitmap(await f.async('blob'));
  } catch {
    bmp = null; // EMF/WMF/TIFF and broken images are skipped
  }
  ctx.images.set(path, bmp);
  return bmp;
}

/* ---------- geometry ---------- */
function boxOf(xfrm: Element | null, ctx: Ctx, ox: number, oy: number, sx: number, sy: number): Box | null {
  const off = kid(xfrm, 'off'), ext = kid(xfrm, 'ext');
  if (!off || !ext) return null;
  return {
    x: ox + num(off, 'x') * sx,
    y: oy + num(off, 'y') * sy,
    w: num(ext, 'cx') * sx,
    h: num(ext, 'cy') * sy,
    rot: num(xfrm, 'rot') / 60000,
    flipH: xfrm?.getAttribute('flipH') === '1',
    flipV: xfrm?.getAttribute('flipV') === '1',
  };
}
function withBox(c: CanvasRenderingContext2D, b: Box, draw: (w: number, h: number) => void) {
  c.save();
  c.translate(b.x + b.w / 2, b.y + b.h / 2);
  if (b.rot) c.rotate((b.rot * Math.PI) / 180);
  c.scale(b.flipH ? -1 : 1, b.flipV ? -1 : 1);
  c.translate(-b.w / 2, -b.h / 2);
  draw(b.w, b.h);
  c.restore();
}
function shapePath(c: CanvasRenderingContext2D, prst: string, w: number, h: number) {
  c.beginPath();
  if (prst === 'ellipse') c.ellipse(w / 2, h / 2, Math.max(1, w / 2), Math.max(1, h / 2), 0, 0, Math.PI * 2);
  else if (prst === 'roundRect') c.roundRect(0, 0, w, h, Math.min(w, h) * 0.16);
  else c.rect(0, 0, w, h);
}

/* ---------- text ---------- */
type PhKind = 'title' | 'body' | 'other';
function drawText(ctx: Ctx, tx: Element, w: number, h: number, kind: PhKind, defColor: string) {
  const { c } = ctx;
  const bodyPr = kid(tx, 'bodyPr');
  const scale = num(kid(bodyPr, 'normAutofit'), 'fontScale', 100000) / 100000;
  const padL = num(bodyPr, 'lIns', 91440) * ctx.sx, padR = num(bodyPr, 'rIns', 91440) * ctx.sx;
  const padT = num(bodyPr, 'tIns', 45720) * ctx.sy, padB = num(bodyPr, 'bIns', 45720) * ctx.sy;
  const maxW = Math.max(10, w - padL - padR);
  const defSz = kind === 'title' ? ctx.titleSz : kind === 'body' ? ctx.bodySz : ctx.otherSz;
  const lines: { text: string; font: string; color: string; size: number; align: string; rtl: boolean }[] = [];
  const all: string[] = [];
  for (const p of kids(tx, 'p')) {
    const pPr = kid(p, 'pPr');
    const runs = Array.from(p.children).filter((k) => k.localName === 'r' || k.localName === 'br' || k.localName === 'fld');
    const text = runs.map((r) => (r.localName === 'br' ? '\n' : find(r, 't')?.textContent || '')).join('');
    const rPr = find(p, 'rPr') || find(p, 'endParaRPr');
    const size = (num(rPr, 'sz', defSz) / 100) * 12700 * ctx.sy * scale;
    const bold = rPr?.getAttribute('b') === '1' || kind === 'title';
    const italic = rPr?.getAttribute('i') === '1';
    const color = colorOf(kid(rPr, 'solidFill'), ctx.theme) || defColor;
    const rtl = pPr?.getAttribute('rtl') === '1' || /[֐-׿]/.test(text);
    const algn = pPr?.getAttribute('algn') || (kind === 'title' && find(tx, 'bodyPr')?.getAttribute('anchor') === 'ctr' ? 'ctr' : rtl ? 'r' : 'l');
    const font = `${italic ? 'italic ' : ''}${bold ? '700' : '400'} ${size}px ${ctx.font}`;
    if (text.trim()) all.push(text.trim());
    c.font = font;
    for (const chunk of (text || ' ').split('\n')) {
      let line = '';
      for (const word of chunk.split(/(\s+)/)) {
        const test = line + word;
        if (line && c.measureText(test).width > maxW) {
          lines.push({ text: line.trimEnd(), font, color, size, align: algn, rtl });
          line = word.trimStart();
        } else line = test;
      }
      lines.push({ text: line, font, color, size, align: algn, rtl });
    }
  }
  const total = lines.reduce((s, l) => s + l.size * 1.2, 0);
  const anchor = bodyPr?.getAttribute('anchor') || (kind === 'title' ? 'ctr' : 't');
  let y = anchor === 'ctr' ? (h - total) / 2 : anchor === 'b' ? h - padB - total : padT;
  c.textBaseline = 'top';
  for (const l of lines) {
    c.font = l.font;
    c.fillStyle = l.color;
    c.direction = l.rtl ? 'rtl' : 'ltr';
    const x = l.align === 'ctr' ? w / 2 : l.align === 'r' ? w - padR : padL;
    c.textAlign = l.align === 'ctr' ? 'center' : l.align === 'r' ? 'right' : 'left';
    c.fillText(l.text, x, y + l.size * 0.1);
    y += l.size * 1.2;
  }
  return all.join(' ');
}

/* ---------- shape tree ---------- */
interface Layer {
  part: Part;
  isSlide: boolean;
  phXfrm: (key: string) => Element | null;
}
const phKey = (ph: Element | null) => (ph ? `${ph.getAttribute('type') || 'body'}|${ph.getAttribute('idx') || ''}` : '');
function phKind(ph: Element | null): PhKind {
  const t = ph?.getAttribute('type') || (ph ? 'body' : '');
  return t === 'title' || t === 'ctrTitle' ? 'title' : t === 'body' || t === 'subTitle' || t === 'obj' ? 'body' : 'other';
}

async function drawTree(ctx: Ctx, tree: Element, layer: Layer, ox: number, oy: number, sx: number, sy: number) {
  const { c, theme } = ctx;
  for (const el of Array.from(tree.children)) {
    const nv = find(el, 'nvPr');
    const ph = kid(nv, 'ph');
    if (ph && !layer.isSlide && el.localName === 'sp') continue; // layout/master placeholders are prompts, not content
    if (el.localName === 'grpSp') {
      const x = find(kid(el, 'grpSpPr'), 'xfrm');
      const off = kid(x, 'off'), ext = kid(x, 'ext'), chOff = kid(x, 'chOff'), chExt = kid(x, 'chExt');
      if (off && ext && chOff && chExt) {
        const nsx = (num(ext, 'cx') * sx) / Math.max(1, num(chExt, 'cx', 1)), nsy = (num(ext, 'cy') * sy) / Math.max(1, num(chExt, 'cy', 1));
        await drawTree(ctx, el, layer, ox + num(off, 'x') * sx - num(chOff, 'x') * nsx, oy + num(off, 'y') * sy - num(chOff, 'y') * nsy, nsx, nsy);
      } else await drawTree(ctx, el, layer, ox, oy, sx, sy);
      continue;
    }
    const spPr = kid(el, 'spPr');
    const xfrm = kid(spPr, 'xfrm') || kid(el, 'xfrm') || (ph ? layer.phXfrm(phKey(ph)) : null);
    const b = boxOf(xfrm, ctx, ox, oy, sx, sy);
    if (!b || b.w < 1 || b.h < 1) continue;

    if (el.localName === 'pic') {
      const img = await image(ctx, layer.part.rels[rid(find(el, 'blip'), 'embed')]);
      if (img) withBox(c, b, (w, h) => c.drawImage(img, 0, 0, w, h));
    } else if (el.localName === 'sp') {
      const prst = find(spPr, 'prstGeom')?.getAttribute('prst') || 'rect';
      const fill = fillColor(spPr, theme);
      const blip = kid(spPr, 'blipFill');
      const ln = kid(spPr, 'ln');
      const lnColor = ln && !kid(ln, 'noFill') ? colorOf(kid(ln, 'solidFill'), theme) : null;
      const img = blip ? await image(ctx, layer.part.rels[rid(find(blip, 'blip'), 'embed')]) : null;
      withBox(c, b, (w, h) => {
        if (fill || img) {
          shapePath(c, prst, w, h);
          if (img) {
            c.save();
            c.clip();
            c.drawImage(img, 0, 0, w, h);
            c.restore();
          } else {
            c.fillStyle = fill!;
            c.fill();
          }
        }
        if (lnColor) {
          shapePath(c, prst, w, h);
          c.strokeStyle = lnColor;
          c.lineWidth = Math.max(1, num(ln, 'w', 12700) * ctx.sx);
          c.stroke();
        }
        const tx = kid(el, 'txBody');
        if (tx) {
          const kind = phKind(ph);
          const text = drawText(ctx, tx, w, h, kind, fill && isDark(fill) ? '#ffffff' : ctx.theme.dk1 || '#111111');
          if (kind === 'title' && text) ctx.titles.push(text);
        }
      });
    } else if (el.localName === 'graphicFrame') {
      const tbl = find(el, 'tbl');
      if (!tbl) continue;
      const cols = kids(kid(tbl, 'tblGrid'), 'gridCol').map((g) => num(g, 'w', 914400) * sx);
      const rtlTbl = kid(tbl, 'tblPr')?.getAttribute('rtl') === '1';
      let y = b.y;
      kids(tbl, 'tr').forEach((tr, ri) => {
        const rh = Math.max(24, num(tr, 'h', 370840) * sy);
        let x = rtlTbl ? b.x + b.w : b.x;
        kids(tr, 'tc').forEach((tc, ci) => {
          const cw = cols[ci] ?? b.w / Math.max(1, cols.length);
          if (rtlTbl) x -= cw;
          const bg = fillColor(kid(tc, 'tcPr'), theme) || (ri === 0 ? theme.accent1 || '#1e3a8a' : ri % 2 ? '#ffffff' : '#f1f5f9');
          c.fillStyle = bg;
          c.fillRect(x, y, cw, rh);
          c.strokeStyle = '#cbd5e1';
          c.lineWidth = 1.5;
          c.strokeRect(x, y, cw, rh);
          const tx = kid(tc, 'txBody');
          if (tx) withBox(c, { x, y, w: cw, h: rh, rot: 0, flipH: false, flipV: false }, (w, h) => drawText(ctx, tx, w, h, 'other', isDark(bg) ? '#ffffff' : '#0f172a'));
          if (!rtlTbl) x += cw;
        });
        y += rh;
      });
    }
  }
}

async function drawBackground(ctx: Ctx, parts: Part[], W: number, H: number) {
  for (const p of parts) {
    const bg = find(p.doc, 'bg');
    if (!bg) continue;
    const bgPr = kid(bg, 'bgPr');
    if (bgPr) {
      const blip = kid(bgPr, 'blipFill');
      const img = blip ? await image(ctx, p.rels[rid(find(blip, 'blip'), 'embed')]) : null;
      if (img) {
        ctx.c.drawImage(img, 0, 0, W, H);
        return;
      }
      const col = fillColor(bgPr, ctx.theme);
      if (col) {
        ctx.c.fillStyle = col;
        ctx.c.fillRect(0, 0, W, H);
        return;
      }
    }
    const ref = kid(bg, 'bgRef');
    const col = ref ? colorOf(ref, ctx.theme) : null;
    if (col) {
      ctx.c.fillStyle = col;
      ctx.c.fillRect(0, 0, W, H);
      return;
    }
  }
  ctx.c.fillStyle = ctx.theme.lt1 || '#ffffff';
  ctx.c.fillRect(0, 0, W, H);
}

function phIndex(...parts: (Part | null)[]) {
  const map = new Map<string, Element>();
  for (const p of [...parts].reverse()) {
    if (!p) continue;
    for (const sp of Array.from(p.doc.getElementsByTagNameNS('*', 'sp'))) {
      const ph = find(sp, 'ph');
      const x = find(kid(sp, 'spPr'), 'xfrm');
      if (!ph || !x) continue;
      const type = ph.getAttribute('type') || 'body', idx = ph.getAttribute('idx') || '';
      map.set(`${type}|${idx}`, x);
      map.set(`${type}|`, x);
      if (idx) map.set(`*|${idx}`, x);
    }
  }
  return (key: string) => {
    const [type, idx] = key.split('|');
    const alt = type === 'ctrTitle' ? 'title' : type === 'subTitle' || type === 'obj' ? 'body' : type;
    return map.get(key) || (idx ? map.get(`*|${idx}`) : null) || map.get(`${type}|`) || map.get(`${alt}|`) || null;
  };
}

export async function pptxToImages(file: File, onProgress?: (done: number, total: number) => void): Promise<PptxSlideImage[]> {
  const buf = new Uint8Array(await file.arrayBuffer());
  if (buf[0] === 0xd0 && buf[1] === 0xcf) throw new Error('קובץ PowerPoint בפורמט ישן (.ppt). פתחו אותו ב-PowerPoint, שמרו כ-.pptx והעלו שוב.');
  if (buf[0] !== 0x50 || buf[1] !== 0x4b) throw new Error('הקובץ אינו מצגת PowerPoint תקינה (.pptx).');
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(buf);
  } catch {
    throw new Error('לא ניתן לפתוח את המצגת. ודאו שהיא לא מוגנת בסיסמה.');
  }
  const pres = await loadPart(zip, 'ppt/presentation.xml');
  if (!pres) throw new Error('הקובץ אינו מכיל מצגת PowerPoint.');
  const sz = find(pres.doc, 'sldSz');
  const cx = num(sz, 'cx', 12192000), cy = num(sz, 'cy', 6858000);
  const W = OUT_W, H = Math.round((OUT_W * cy) / cx);

  const themePart = pres.rels['type:theme'] ? await loadPart(zip, pres.rels['type:theme']) : null;
  const theme: Theme = {};
  const scheme = find(themePart?.doc ?? null, 'clrScheme');
  for (const k of Array.from(scheme?.children || [])) {
    const col = colorOf(k, {});
    if (col) theme[k.localName] = col;
  }

  const order = kids(find(pres.doc, 'sldIdLst'), 'sldId').map((s) => pres.rels[rid(s, 'id')]).filter((p) => p && zip.file(p));
  if (!order.length) throw new Error('לא נמצאו שקופיות במצגת.');

  const font = `${getComputedStyle(document.body).fontFamily || 'Arial'}, Arial, sans-serif`;
  try {
    await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 800))]);
  } catch {
    /* ignore */
  }
  const images = new Map<string, ImageBitmap | null>();
  const out: PptxSlideImage[] = [];
  for (let i = 0; i < order.length; i++) {
    onProgress?.(i, order.length);
    const slide = await loadPart(zip, order[i]);
    if (!slide) continue;
    if (find(slide.doc, 'sld')?.getAttribute('show') === '0') continue; // hidden slide
    const layout = slide.rels['type:slideLayout'] ? await loadPart(zip, slide.rels['type:slideLayout']) : null;
    const master = layout?.rels['type:slideMaster'] ? await loadPart(zip, layout.rels['type:slideMaster']) : null;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const c = canvas.getContext('2d')!;
    const txSz = (name: string, d: number) => num(find(find(find(master?.doc ?? null, name), 'lvl1pPr'), 'defRPr'), 'sz', d);
    const ctx: Ctx = { zip, c, theme, sx: W / cx, sy: H / cy, font, images, titleSz: txSz('titleStyle', 4400), bodySz: txSz('bodyStyle', 2800), otherSz: txSz('otherStyle', 1800), titles: [] };
    await drawBackground(ctx, [slide, layout, master].filter(Boolean) as Part[], W, H);
    const phX = phIndex(slide, layout, master);
    const showMaster = find(slide.doc, 'sld')?.getAttribute('showMasterSp') !== '0' && find(layout?.doc ?? null, 'sldLayout')?.getAttribute('showMasterSp') !== '0';
    if (master && showMaster) await drawTree(ctx, find(master.doc, 'spTree')!, { part: master, isSlide: false, phXfrm: phX }, 0, 0, ctx.sx, ctx.sy);
    if (layout) await drawTree(ctx, find(layout.doc, 'spTree')!, { part: layout, isSlide: false, phXfrm: phX }, 0, 0, ctx.sx, ctx.sy);
    await drawTree(ctx, find(slide.doc, 'spTree')!, { part: slide, isSlide: true, phXfrm: phX }, 0, 0, ctx.sx, ctx.sy);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.9));
    if (blob) out.push({ blob, title: ctx.titles[0] || '' });
  }
  onProgress?.(order.length, order.length);
  return out;
}
