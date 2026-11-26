import type { Block } from './model';

/** Pré-visualização do relatório (mesmos blocos do .docx). */
export default function ReportPreview({ blocks }: { blocks: Block[] }) {
  return (
    <article className="mx-auto max-w-[800px] bg-white px-6 py-8 font-[Arial,sans-serif] text-[13px] leading-relaxed text-[#333] shadow-sm ring-1 ring-slate-200 sm:px-14 sm:py-12">
      {blocks.map((b, i) => {
        switch (b.kind) {
          case 'logo':
            return <img key={i} src={b.dataUrl} alt="" className="mx-auto mb-4 max-h-24 max-w-[260px] object-contain" />;
          case 'band':
            return <div key={i} className="-mr-6 mb-6 h-5 bg-[#B2E4E4] sm:-mr-14" />;
          case 'issuer':
            return <p key={i} className="font-bold">{b.text}</p>;
          case 'muted':
            return <p key={i} className={`text-[#8A8A8A] ${b.bold ? 'font-bold' : ''}`}>{b.text}</p>;
          case 'label':
            return (
              <p key={i} className="text-[#8A8A8A]">
                <strong>{b.label}</strong> {b.text}
              </p>
            );
          case 'title':
            return <h1 key={i} className="my-5 text-2xl">{b.text}</h1>;
          case 'h1':
            return <h2 key={i} className="mt-7 mb-3 text-lg">{b.text}</h2>;
          case 'h2':
            return <h3 key={i} className="mt-5 mb-2 font-bold text-[#555]">{b.text}</h3>;
          case 'h3':
            return <h4 key={i} className="mt-4 mb-1 font-bold">{b.text}</h4>;
          case 'p':
            return <p key={i} className="mb-3">{b.text}</p>;
          case 'bullets':
            return (
              <ul key={i} className="mb-3 space-y-1.5 pl-6">
                {b.items.map((item, j) => (
                  <li key={j} className="relative before:absolute before:-left-5 before:content-['➔']">{item}</li>
                ))}
              </ul>
            );
          case 'table':
            return (
              <div key={i} className="my-3 overflow-x-auto">
                <table className="w-full border-collapse text-[11.5px]">
                  <thead>
                    <tr>
                      {b.header.map((h, j) => (
                        <th
                          key={j}
                          style={{ width: `${b.widths[j]}%` }}
                          className={`border border-[#BFBFBF] bg-[#3F3F3F] px-2 py-1.5 font-normal text-white ${b.align[j] === 'center' ? 'text-center' : 'text-left'}`}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.map((row, r) => (
                      <tr key={r}>
                        {row.map((c, j) => (
                          <td
                            key={j}
                            className={`border border-[#BFBFBF] px-2 py-1.5 ${b.align[j] === 'center' ? 'text-center' : 'text-left'}`}
                          >
                            {c.text}
                            {c.sup && <span className="ml-0.5 text-[#0f6b6b]"> {c.sup}</span>}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case 'small':
            return <p key={i} className="mb-2 text-[11px] text-[#555]">{b.text}</p>;
          case 'spacer':
            return <div key={i} className="h-4" />;
          case 'signature':
            return (
              <div key={i} className="mt-14">
                <div className="mb-1 w-64 border-b border-[#999]" />
                {b.name && <p className="font-bold">{b.name}</p>}
                {b.role && <p>{b.role}</p>}
                <p className="mt-2 text-[#8A8A8A] italic">{b.issuer}</p>
                <p className="mt-2 text-[#8A8A8A] italic">{b.date}</p>
              </div>
            );
          default:
            return null;
        }
      })}
    </article>
  );
}
