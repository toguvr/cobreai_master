import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';
import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces';
import type { Block, Cell } from './model';
import { SIGNATURE_ANCHOR } from './anchor';

// pdfmake 0.2: as fontes vêm num vfs separado.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
(pdfMake as any).vfs = (pdfFonts as any).pdfMake?.vfs ?? (pdfFonts as any).vfs ?? pdfFonts;

const TEXT = '#333333';
const MUTED = '#8A8A8A';
const HEAD_BG = '#3F3F3F';
const BAND = '#B2E4E4';
const PAGE_W = 595.28 - 70 - 56; // A4 menos margens

const SUP_MAP: Record<string, string> = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9' };

/**
 * Troca dígitos sobrescritos Unicode ("¹", "⁴"…) por texto com `sup`: a
 * fonte padrão do pdfmake não tem todos esses caracteres.
 */
function rich(text: string, extra: Record<string, unknown> = {}): Content {
  const runs: { sup: boolean; text: string }[] = [];
  for (const ch of text) {
    const sup = ch in SUP_MAP;
    const value = sup ? SUP_MAP[ch] : ch;
    const last = runs[runs.length - 1];
    if (last && last.sup === sup) last.text += value;
    else runs.push({ sup, text: value });
  }
  // `sup` do pdfmake aumenta a altura da linha e joga o texto para baixo;
  // em parágrafo, o número vai só menor e um pouco afastado.
  return {
    text: runs.map(r =>
      r.sup ? { ...extra, text: `${r.text} `, fontSize: 6.5, color: '#0f6b6b' } : { ...extra, text: r.text },
    ),
  } as Content;
}

function cell(c: Cell, align: 'left' | 'center', header = false): Content {
  const style = header
    ? { color: '#FFFFFF', bold: true }
    : { color: '#222222', bold: c.bold };
  const parts: Content[] = [{ text: c.text, ...style }];
  if (c.sup) parts.push({ text: ` ${[...c.sup].map(ch => SUP_MAP[ch] ?? ch).join('')}`, sup: true, color: '#0f6b6b' } as Content);
  return { text: parts as never, alignment: align, fontSize: 8.5, fillColor: header ? HEAD_BG : undefined };
}

function toContent(b: Block): Content | Content[] {
  switch (b.kind) {
    case 'logo':
      return { image: b.dataUrl, fit: [170, 70], alignment: 'center', margin: [0, 0, 0, 10] };
    case 'band':
      return { canvas: [{ type: 'rect', x: 0, y: 0, w: PAGE_W + 56, h: 12, color: BAND }], margin: [0, 0, 0, 14] };
    case 'issuer':
      return { text: b.text, bold: true, fontSize: 10.5 };
    case 'muted':
      return { text: b.text, bold: b.bold, color: MUTED, margin: [0, 1, 0, 1] };
    case 'label':
      return { text: [{ text: `${b.label} `, bold: true }, b.text], color: MUTED, margin: [0, 1, 0, 1] };
    case 'title':
      return { text: b.text, fontSize: 17, margin: [0, 12, 0, 12] };
    case 'h1':
      return { text: b.text, fontSize: 14, margin: [0, 16, 0, 8], headlineLevel: 1 } as Content;
    case 'h2':
      return { text: b.text, bold: true, fontSize: 11, color: '#555555', margin: [0, 10, 0, 6] };
    case 'h3':
      return { text: b.text, bold: true, margin: [0, 8, 0, 4] };
    case 'p':
      return { ...(rich(b.text) as object), margin: [0, 0, 0, 8], lineHeight: 1.25 } as Content;
    case 'bullets':
      return { ul: b.items.map(i => ({ text: i, lineHeight: 1.25, margin: [0, 0, 0, 4] })), margin: [10, 0, 0, 8] } as Content;
    case 'table':
      return {
        table: {
          headerRows: 1,
          dontBreakRows: true,
          widths: b.widths.map(w => `${w}%`),
          body: [
            b.header.map((h, i) => cell({ text: h }, b.align[i] ?? 'left', true)),
            ...b.rows.map(r => r.map((c, i) => cell(c, b.align[i] ?? 'left'))),
          ],
        },
        layout: {
          hLineColor: () => '#BFBFBF',
          vLineColor: () => '#BFBFBF',
          hLineWidth: () => 0.6,
          vLineWidth: () => 0.6,
          paddingTop: () => 3,
          paddingBottom: () => 3,
        },
        margin: [0, 4, 0, 8],
      };
    case 'small':
      return { ...(rich(b.text, { fontSize: 8.5, color: '#555555' }) as object), margin: [0, 0, 0, 6] } as Content;
    case 'spacer':
      return { text: ' ', margin: [0, 0, 0, 8] };
    case 'signature':
      return {
        unbreakable: true,
        stack: [
          // Âncora invisível para o DocuSign posicionar a assinatura.
          { text: SIGNATURE_ANCHOR, color: '#FFFFFF', fontSize: 6, margin: [0, 40, 0, 0] },
          { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 230, y2: 0, lineWidth: 0.7, lineColor: '#999999' }] },
          ...(b.name ? [{ text: b.name, bold: true, margin: [0, 4, 0, 0] } as Content] : []),
          ...(b.role ? [{ text: b.role } as Content] : []),
          { text: b.issuer, italics: true, color: MUTED, margin: [0, 8, 0, 0] },
          { text: b.date, italics: true, color: MUTED, margin: [0, 6, 0, 0] },
        ],
      } as Content;
    default:
      return [];
  }
}

export function buildPdfDefinition(blocks: Block[]): TDocumentDefinitions {
  return {
    pageSize: 'A4',
    pageMargins: [70, 50, 56, 50],
    defaultStyle: { font: 'Roboto', fontSize: 10, color: TEXT },
    info: { title: 'Relatório de fechamento de faturamento', creator: 'Cobreai Master' },
    footer: (current: number, total: number) => ({
      text: `Página ${current} de ${total}`,
      alignment: 'right',
      fontSize: 8,
      color: MUTED,
      margin: [0, 18, 56, 0],
    }),
    // Título de seção nunca fica sozinho no pé da página.
    pageBreakBefore: (node, following) =>
      node.headlineLevel === 1 && following.length === 0,
    content: blocks.flatMap(b => toContent(b) as Content),
  };
}

export function renderPdf(blocks: Block[]): Promise<Blob> {
  return new Promise(resolve => {
    pdfMake.createPdf(buildPdfDefinition(blocks)).getBlob(resolve);
  });
}

export async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < buffer.length; i += chunk) {
    binary += String.fromCharCode(...buffer.subarray(i, i + chunk));
  }
  return btoa(binary);
}
