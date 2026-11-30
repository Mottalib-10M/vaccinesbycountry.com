/**
 * Renders one declarative calculator (src/lib/tool-specs.ts): fields on the left, the result card on the
 * right (data-resultat), folded advanced options, a share link written only after a user action.
 * First render = build defaults; a shared link is read after mount (RECETTE §17.5).
 */
import { useEffect, useMemo, useState } from 'react';
import NumberField from '../ui/NumberField';
import SelectField from '../ui/SelectField';
import { Choice, ResultCard, Rows, ShareRow } from './parts';
import { readParams, updateURL } from '../../lib/url-state';
import { getTool } from '../../lib/tool-specs';
import { visible, labelOf, type Input, type V } from '../../lib/tool-types';

interface Props { kind: string; arg?: string; methodHref?: string; idPrefix?: string }

export default function SpecTool({ kind, arg, methodHref, idPrefix = 't' }: Props) {
  const spec = useMemo(() => getTool(kind, arg ? JSON.parse(arg) : undefined), [kind, arg]);
  const defaults = useMemo(() => Object.fromEntries(spec.inputs.map((i) => [i.id, i.def])) as V, [spec]);
  const [v, setV] = useState<V>(defaults);
  useEffect(() => {
    const u = readParams(window.location.search);
    if (![...u.keys()].length) return;
    const next: V = { ...defaults };
    for (const i of spec.inputs) {
      const x = u.get(i.id);
      if (x === null) continue;
      if (i.kind === 'choice' || i.kind === 'select') { if (i.options.some((o) => o.value === x)) next[i.id] = x; }
      else { const f = parseFloat(x); if (!isNaN(f)) next[i.id] = Math.min(f, i.max ?? Infinity); }
    }
    setV(fit(next));
  }, []);
  useEffect(() => updateURL(v as Record<string, string | number>), [v]);
  const out = useMemo(() => spec.run(v), [v, spec]);
  /** A select whose options depend on another field (states priced for the chosen trade) falls back to its first option. */
  const fit = (o: V): V => {
    const next = { ...o };
    for (const i of spec.inputs) if (i.kind === 'select' && i.dyn) { const opts = i.dyn(next); if (!opts.some((x) => x.value === String(next[i.id]))) next[i.id] = opts[0]?.value ?? ''; }
    return next;
  };
  const set = (id: string) => (x: number | string) => setV((o) => fit({ ...o, [id]: x }));
  const field = (i: Input) => {
    const id = `${idPrefix}-${i.id}`;
    const cls = i.wide ? 'sm:col-span-2' : '';
    if (i.kind === 'choice') return <div key={i.id} className={`grid grid-rows-subgrid row-span-3 ${cls}`}><Choice id={id} label={labelOf(i, v)} value={String(v[i.id])} options={i.options} onChange={set(i.id)} /></div>;
    if (i.kind === 'select') return <SelectField key={i.id} id={id} label={labelOf(i, v)} value={String(v[i.id])} onChange={set(i.id)} options={i.dyn ? i.dyn(v) : i.options} help={i.help} className={cls} />;
    return <NumberField key={i.id} id={id} label={labelOf(i, v)} value={Number(v[i.id])} onChange={set(i.id)} unit={i.unit} max={i.max} decimals={i.decimals} help={i.help} className={cls} />;
  };
  const main = spec.inputs.filter((i) => !i.adv && visible(i, v)), adv = spec.inputs.filter((i) => i.adv && visible(i, v));
  const one = main.length === 1 && adv.length === 0;
  return (
    <div className="rounded-xl border border-navy-200 bg-white p-4 sm:p-5">
      <div className={`grid gap-5 ${one ? '' : 'lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]'}`}>
        {/* Sur ordinateur, le tableau détaillé passe sous les champs, dans la même colonne, à gauche du résultat : sous le
            formulaire court, il restait 250 à 390 px de vide (check-rendu, 2026-11-30). Mobile (contents) : champs, résultat, tableau, comme avant.
            Un seul champ : champ, résultat sur toute la largeur, puis tableau (côte à côte, le champ seul laissait un grand vide). */}
        <div className={one ? 'contents' : 'contents lg:block lg:min-w-0'}>
        <form className={`grid content-start ${one ? 'lg:max-w-md' : ''} grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2`} onSubmit={(e) => e.preventDefault()}>
          {main.map(field)}
          {adv.length > 0 && (
            <details className="sm:col-span-2 rounded-lg border border-navy-200 px-3 py-2">
              <summary className="cursor-pointer text-sm font-medium text-navy-700">More options</summary>
              <div className="mt-3 grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">{adv.map(field)}</div>
            </details>
          )}
        </form>
      {out.table && (
        <div className={`order-last min-w-0 overflow-x-auto ${one ? '' : 'lg:order-none lg:mt-5'}`}>
          <table className="w-full text-sm">
            {out.table.caption && <caption className="mb-2 text-left text-sm text-navy-700">{out.table.caption}</caption>}
            <thead><tr>{out.table.headers.map((h, i) => <th key={h} scope="col" className={`border-b border-navy-200 px-2 py-1.5 font-semibold text-navy-900 ${out.table!.align?.[i] === 'r' ? 'text-right' : 'text-left'}`}>{h}</th>)}</tr></thead>
            <tbody>{out.table.rows.map((r, k) => <tr key={k}>{r.map((c, i) => <td key={i} className={`tabular-nums border-b border-navy-100 px-2 py-1.5 text-navy-800 ${out.table!.align?.[i] === 'r' ? 'text-right' : 'text-left'}`}>{c}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )}
        </div>
        <ResultCard label={out.label} value={out.value} sub={out.sub} wide={one} className={out.table && !one ? 'resultat-collant lg:self-start' : ''}>
          <Rows rows={out.rows} />
          {out.note && <p className="mt-2 text-xs text-navy-600">{out.note}</p>}
          <ShareRow methodHref={methodHref} />
        </ResultCard>
      </div>
    </div>
  );
}
