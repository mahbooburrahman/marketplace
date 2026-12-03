import { useMemo, useState } from 'react';
import { Download, MapPin, Plus, Printer, Search as SearchIcon, Trash2 } from 'lucide-react';
import { api } from '../../lib/api';
import { useFetch, usePageMeta } from '../../lib/hooks';
import { money } from '../../lib/format';
import { useToast } from '../../context/ToastContext';
import { Button, ConfirmDialog, EmptyState, ErrorState, Input, Modal, PageHeader, RowsSkeleton, Select, StatusBadge, errMsg } from '../../components/ui';

interface Loc { id: string; name: string }
interface Item { id: string; slug: string; title: string; sku: string | null; stock_qty: number | null; price: number; currency: string; status: string; by_location: Record<string, number> | null }

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string));
// Quote CSV cells and neutralise spreadsheet formulas.
const cell = (v: string | number | null | undefined) => {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export default function Stock() {
  usePageMeta('My stock');
  const toast = useToast();
  const { data, error, loading, reload } = useFetch<{ locations: Loc[]; items: Item[] }>('/api/my/stock');
  const [term, setTerm] = useState('');
  const [view, setView] = useState('all');
  const [where, setWhere] = useState('');
  const [edit, setEdit] = useState<Record<string, string>>({});
  const [manage, setManage] = useState(false);
  const [newLoc, setNewLoc] = useState('');
  const [busy, setBusy] = useState(false);
  const [delLoc, setDelLoc] = useState<Loc | null>(null);

  const locs = data?.locations ?? [];
  const items = useMemo(() => {
    const t = term.trim().toLowerCase();
    return (data?.items ?? []).filter((i) => {
      if (view === 'live' && i.status !== 'published') return false;
      if (view === 'sold' && i.status !== 'sold') return false;
      if (view === 'low' && !(i.stock_qty != null && i.stock_qty <= 5)) return false;
      if (where && !((i.by_location?.[where] ?? 0) > 0)) return false;
      return !t || i.title.toLowerCase().includes(t) || (i.sku ?? '').toLowerCase().includes(t);
    });
  }, [data, term, view, where]);
  const units = items.reduce((n, i) => n + (where ? (i.by_location?.[where] ?? 0) : (i.stock_qty ?? 0)), 0);

  const keyOf = (id: string, loc: string) => `${id}:${loc}`;
  const saveCell = async (i: Item, loc: string) => {
    const k = keyOf(i.id, loc);
    const raw = edit[k];
    const cur = loc === 'total' ? i.stock_qty : i.by_location?.[loc];
    if (raw === undefined || raw === String(cur ?? '')) return;
    if (raw === '') return setEdit((e) => { const n = { ...e }; delete n[k]; return n; });
    try {
      if (loc === 'total') await api.post(`/api/my/listings/${i.id}/stock`, { stock_qty: Number(raw) });
      else await api.put(`/api/my/stock/items/${i.id}/locations/${loc}`, { qty: Number(raw) });
      setEdit((e) => { const n = { ...e }; delete n[k]; return n; });
      toast('Stock updated');
      reload();
    } catch (e) { toast(errMsg(e), 'error'); }
  };

  const addLoc = async () => {
    if (!newLoc.trim()) return;
    setBusy(true);
    try { await api.post('/api/my/stock/locations', { name: newLoc.trim() }); setNewLoc(''); reload(); } catch (e) { toast(errMsg(e), 'error'); } finally { setBusy(false); }
  };
  const renameLoc = async (l: Loc, name: string) => {
    if (!name.trim() || name.trim() === l.name) return;
    try { await api.patch(`/api/my/stock/locations/${l.id}`, { name: name.trim() }); toast('Location renamed'); reload(); } catch (e) { toast(errMsg(e), 'error'); reload(); }
  };
  const removeLoc = async () => {
    if (!delLoc) return;
    try { await api.del(`/api/my/stock/locations/${delLoc.id}`); toast('Location deleted'); if (where === delLoc.id) setWhere(''); setDelLoc(null); reload(); } catch (e) { toast(errMsg(e), 'error'); }
  };

  const head = ['Name', 'SKU / HS code', ...locs.map((l) => l.name), 'Total quantity', 'Price', 'Currency', 'Status'];
  const rows = () => items.map((i) => [i.title, i.sku ?? '', ...locs.map((l) => i.by_location?.[l.id] ?? ''), i.stock_qty ?? '', i.price, i.currency, i.status]);
  const download = () => {
    const csv = '﻿' + [head, ...rows()].map((r) => r.map(cell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `stock-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const print = () => {
    const w = window.open('', '_blank');
    if (!w) return toast('Please allow pop-ups to print.', 'error');
    const th = ['#', 'Name', 'SKU / HS code', ...locs.map((l) => l.name), 'Total', 'Price', 'Status'].map((h) => `<th>${esc(h)}</th>`).join('');
    const body = items.map((i, k) => `<tr><td>${k + 1}</td><td>${esc(i.title)}</td><td>${esc(i.sku ?? '')}</td>${locs.map((l) => `<td class="n">${i.by_location?.[l.id] ?? ''}</td>`).join('')}<td class="n"><b>${i.stock_qty ?? ''}</b></td><td class="n">${esc(money(i.price, i.currency))}</td><td>${esc(i.status.replace('_', ' '))}</td></tr>`).join('');
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Stock list</title><style>
      body{font-family:system-ui,Arial,sans-serif;margin:24px;color:#111}h1{font-size:20px;margin:0 0 4px}p{margin:0 0 14px;color:#555;font-size:13px}
      table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #ccc;padding:5px 7px;text-align:left}th{background:#f3f3f3}.n{text-align:right}
    </style></head><body><h1>Stock list</h1><p>${new Date().toLocaleDateString('en-CA')} · ${items.length} items · ${units} units</p>
    <table><thead><tr>${th}</tr></thead><tbody>${body}</tbody></table>
    <script>window.onload=function(){window.print()}<\/script></body></html>`);
    w.document.close();
  };

  return (
    <div>
      <PageHeader title="My stock" subtitle="Keep track of how much stock you have and where it is. Search by name or SKU / HS code, then print or download the list."
        actions={<div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => setManage(true)}><MapPin size={16} /> Locations ({locs.length})</Button><Button variant="outline" onClick={download} disabled={!items.length}><Download size={16} /> Download</Button><Button variant="outline" onClick={print} disabled={!items.length}><Printer size={16} /> Print</Button></div>} />
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <SearchIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <Input className="pl-9" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search by name or SKU / HS code" aria-label="Search stock" />
        </div>
        {locs.length > 0 && (
          <Select value={where} onChange={(e) => setWhere(e.target.value)} className="w-full sm:w-48" aria-label="Location">
            <option value="">All locations</option>
            {locs.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </Select>
        )}
        <Select value={view} onChange={(e) => setView(e.target.value)} className="w-full sm:w-48" aria-label="Filter">
          <option value="all">All items</option>
          <option value="live">Live only</option>
          <option value="sold">Sold only</option>
          <option value="low">Low stock (5 or less)</option>
        </Select>
      </div>
      {locs.length === 0 && !loading && !error && (
        <p className="rounded-xl bg-brand-soft text-brand-dark text-sm p-3 mb-4">Do you keep stock in more than one place (godam, shop, warehouse)? Tap <b>Locations</b> to add them, then enter the quantity of each item in each location.</p>
      )}
      {error ? <ErrorState error={error} retry={reload} /> : loading ? <RowsSkeleton /> : items.length === 0 ? (
        <div className="card"><EmptyState title={term || view !== 'all' || where ? 'No items match' : 'No stock yet'} body={term || view !== 'all' || where ? 'Try a different search or filter.' : 'Create a listing and it appears here.'} /></div>
      ) : (
        <>
          <p className="text-sm text-muted mb-2">{items.length} items · {units.toLocaleString()} units{where ? ` in ${locs.find((l) => l.id === where)?.name}` : ' in stock'}</p>
          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-stone-50 text-left text-muted"><tr>
                <th className="px-4 py-3">Name</th><th className="px-4 py-3">SKU / HS code</th>
                {locs.map((l) => <th key={l.id} className="px-3 py-3 whitespace-nowrap">{l.name}</th>)}
                <th className="px-3 py-3">Total</th><th className="px-4 py-3">Price</th><th className="px-4 py-3">Status</th>
              </tr></thead>
              <tbody className="divide-y divide-line">
                {items.map((i) => (
                  <tr key={i.id}>
                    <td className="px-4 py-3 min-w-[200px] break-words">{i.title}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{i.sku || <span className="text-muted">—</span>}</td>
                    {locs.map((l) => {
                      const k = keyOf(i.id, l.id);
                      return (
                        <td key={l.id} className="px-3 py-2">
                          <Input inputMode="numeric" aria-label={`${l.name} quantity for ${i.title}`} className="w-20" placeholder="0" value={edit[k] ?? String(i.by_location?.[l.id] ?? '')}
                            onChange={(e) => setEdit({ ...edit, [k]: e.target.value.replace(/\D/g, '').slice(0, 7) })} onBlur={() => saveCell(i, l.id)} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
                        </td>
                      );
                    })}
                    <td className="px-3 py-2">
                      {i.by_location ? <b>{i.stock_qty ?? 0}</b> : (
                        <Input inputMode="numeric" aria-label={`Total quantity for ${i.title}`} className="w-20" placeholder="—" value={edit[keyOf(i.id, 'total')] ?? (i.stock_qty == null ? '' : String(i.stock_qty))}
                          onChange={(e) => setEdit({ ...edit, [keyOf(i.id, 'total')]: e.target.value.replace(/\D/g, '').slice(0, 7) })} onBlur={() => saveCell(i, 'total')} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{money(i.price, i.currency)}</td>
                    <td className="px-4 py-3"><StatusBadge status={i.status} kind="listing" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {locs.length > 0 && <p className="text-xs text-muted mt-2">Once you enter a quantity in a location, the Total is added up for you.</p>}
        </>
      )}

      {manage && (
        <Modal open onClose={() => setManage(false)} title="Stock locations" footer={<Button onClick={() => setManage(false)}>Done</Button>}>
          <div className="space-y-4">
            <p className="text-sm text-muted">Add each place where you keep stock, for example “Godam 1”, “Main shop” or “Warehouse”. You can add up to 20.</p>
            <div className="flex gap-2">
              <Input value={newLoc} maxLength={60} placeholder="Location name" onChange={(e) => setNewLoc(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addLoc()} aria-label="New location name" />
              <Button loading={busy} onClick={addLoc}><Plus size={16} /> Add</Button>
            </div>
            {locs.length === 0 ? <p className="text-sm text-muted">No locations yet.</p> : (
              <ul className="space-y-2">
                {locs.map((l) => (
                  <li key={l.id} className="flex items-center gap-2">
                    <Input defaultValue={l.name} maxLength={60} aria-label={`Rename ${l.name}`} onBlur={(e) => renameLoc(l, e.target.value)} />
                    <Button variant="ghost" size="sm" className="text-red-600 shrink-0" aria-label={`Delete ${l.name}`} onClick={() => setDelLoc(l)}><Trash2 size={16} /></Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Modal>
      )}
      <ConfirmDialog open={!!delLoc} onClose={() => setDelLoc(null)} onConfirm={removeLoc} danger title={`Delete “${delLoc?.name}”?`} body="The quantities you entered for this location are removed and the item totals are recalculated. Your listings are not affected." confirmLabel="Delete location" />
    </div>
  );
}
