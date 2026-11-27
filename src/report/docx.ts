import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  ImageRun,
  LevelFormat,
  Packer,
  PageNumber,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  type ParagraphChild,
} from 'docx';
import type { Block, Cell } from './model';
import { SIGNATURE_ANCHOR } from './anchor';

const FONT = 'Arial';
const TEXT = '333333';
const MUTED = '8A8A8A';
const HEAD_BG = '3F3F3F';
const BAND = 'B2E4E4';
const BORDER = { style: BorderStyle.SINGLE, size: 4, color: 'BFBFBF' };

function dataUrlToBytes(dataUrl: string): { data: Uint8Array; type: 'png' | 'jpg' } {
  const [meta, b64] = dataUrl.split(',');
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return { data: bytes, type: meta.includes('png') ? 'png' : 'jpg' };
}

async function imageSize(dataUrl: string, maxW: number, maxH: number) {
  const img = new Image();
  img.src = dataUrl;
  await img.decode();
  const ratio = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight, 1);
  return { width: Math.round(img.naturalWidth * ratio), height: Math.round(img.naturalHeight * ratio) };
}

function run(text: string, opts: { bold?: boolean; size?: number; color?: string; italics?: boolean; superScript?: boolean } = {}) {
  return new TextRun({ text, font: FONT, size: opts.size ?? 21, color: opts.color ?? TEXT, bold: opts.bold, italics: opts.italics, superScript: opts.superScript });
}

function cellParagraph(cell: Cell, align: 'left' | 'center', header = false): Paragraph {
  const children: ParagraphChild[] = [
    run(cell.text, { size: 18, bold: header || cell.bold, color: header ? 'FFFFFF' : '222222' }),
  ];
  if (cell.sup) children.push(run(` ${cell.sup}`, { size: 18, color: '222222' }));
  return new Paragraph({
    alignment: align === 'center' ? AlignmentType.CENTER : AlignmentType.LEFT,
    children,
  });
}

function table(block: Extract<Block, { kind: 'table' }>): Table {
  const borders = { top: BORDER, bottom: BORDER, left: BORDER, right: BORDER };
  const margins = { top: 60, bottom: 60, left: 90, right: 90 };
  const header = new TableRow({
    tableHeader: true,
    children: block.header.map((h, i) =>
      new TableCell({
        width: { size: block.widths[i], type: WidthType.PERCENTAGE },
        shading: { type: ShadingType.CLEAR, color: 'auto', fill: HEAD_BG },
        borders,
        margins,
        children: [cellParagraph({ text: h }, block.align[i] ?? 'left', true)],
      }),
    ),
  });
  const rows = block.rows.map(
    r =>
      new TableRow({
        cantSplit: true,
        children: r.map((c, i) =>
          new TableCell({
            width: { size: block.widths[i], type: WidthType.PERCENTAGE },
            borders,
            margins,
            children: [cellParagraph(c, block.align[i] ?? 'left')],
          }),
        ),
      }),
  );
  return new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: [header, ...rows] });
}

/** Desenha os blocos do relatório num .docx (A4). */
export async function renderDocx(blocks: Block[]): Promise<Blob> {
  const children: (Paragraph | Table)[] = [];

  for (const b of blocks) {
    switch (b.kind) {
      case 'logo': {
        const { data, type } = dataUrlToBytes(b.dataUrl);
        const size = await imageSize(b.dataUrl, 220, 90);
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 160 },
            children: [new ImageRun({ data, type, transformation: size })],
          }),
        );
        break;
      }
      case 'band':
        children.push(
          new Paragraph({
            shading: { type: ShadingType.CLEAR, color: 'auto', fill: BAND },
            spacing: { after: 240 },
            children: [run(' ', { size: 16 })],
          }),
        );
        break;
      case 'issuer':
        children.push(new Paragraph({ children: [run(b.text, { bold: true, size: 22 })] }));
        break;
      case 'muted':
        children.push(new Paragraph({ spacing: { after: 40 }, children: [run(b.text, { bold: b.bold, color: MUTED })] }));
        break;
      case 'label':
        children.push(
          new Paragraph({
            spacing: { after: 40 },
            children: [run(`${b.label} `, { bold: true, color: MUTED }), run(b.text, { color: MUTED })],
          }),
        );
        break;
      case 'title':
        children.push(new Paragraph({ spacing: { before: 240, after: 240 }, children: [run(b.text, { size: 34 })] }));
        break;
      case 'h1':
        children.push(new Paragraph({ keepNext: true, spacing: { before: 320, after: 160 }, children: [run(b.text, { size: 28 })] }));
        break;
      case 'h2':
        children.push(new Paragraph({ keepNext: true, spacing: { before: 200, after: 120 }, children: [run(b.text, { bold: true, size: 22, color: '555555' })] }));
        break;
      case 'h3':
        children.push(new Paragraph({ keepNext: true, spacing: { before: 160, after: 80 }, children: [run(b.text, { bold: true })] }));
        break;
      case 'p':
        children.push(new Paragraph({ spacing: { after: 160, line: 300 }, children: [run(b.text)] }));
        break;
      case 'bullets':
        b.items.forEach(item =>
          children.push(
            new Paragraph({ numbering: { reference: 'arrows', level: 0 }, spacing: { after: 100, line: 300 }, children: [run(item)] }),
          ),
        );
        break;
      case 'table':
        children.push(table(b));
        children.push(new Paragraph({ spacing: { after: 80 }, children: [] }));
        break;
      case 'small':
        children.push(new Paragraph({ spacing: { after: 120 }, children: [run(b.text, { size: 17, color: '555555' })] }));
        break;
      case 'spacer':
        children.push(new Paragraph({ spacing: { after: 240 }, children: [] }));
        break;
      case 'signature':
        // Âncora invisível (branca) para o DocuSign posicionar a assinatura,
        // inclusive se o .docx for editado e exportado em PDF.
        children.push(new Paragraph({ spacing: { before: 700 }, children: [run(SIGNATURE_ANCHOR, { size: 12, color: 'FFFFFF' })] }));
        children.push(new Paragraph({ children: [run('_'.repeat(40), { color: '999999' })] }));
        if (b.name) children.push(new Paragraph({ children: [run(b.name, { bold: true })] }));
        if (b.role) children.push(new Paragraph({ children: [run(b.role)] }));
        children.push(new Paragraph({ spacing: { before: 120 }, children: [run(b.issuer, { italics: true, color: MUTED })] }));
        children.push(new Paragraph({ spacing: { before: 120 }, children: [run(b.date, { italics: true, color: MUTED })] }));
        break;
    }
  }

  const doc = new Document({
    creator: 'Cobreai Master',
    numbering: {
      config: [
        {
          reference: 'arrows',
          levels: [
            {
              level: 0,
              format: LevelFormat.BULLET,
              text: '➔',
              alignment: AlignmentType.LEFT,
              style: { paragraph: { indent: { left: 720, hanging: 360 } } },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { top: 1134, bottom: 1134, left: 1304, right: 1134 },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({ font: FONT, size: 16, color: MUTED, children: ['Página ', PageNumber.CURRENT, ' de ', PageNumber.TOTAL_PAGES] }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });

  return Packer.toBlob(doc);
}
