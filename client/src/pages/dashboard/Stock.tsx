import { useMemo, useState } from 'react';
import { Download, Printer, Search as SearchIcon } from 'lucide-react';
import { api } from '../../lib/api';
import { useFetch, usePageMeta } from '../../lib/hooks';
import { money } from '../../lib/format';
import { useToast } from '../../context/ToastContext';
import { Button, EmptyState, ErrorState, Input, PageHeader, RowsSkeleton, Select, StatusBadge, errMsg } from '../../components/ui';

interface Item { id: string; slug: string; title: string; sku: string | null; stock_qty: number | null; stock_location: string | null; price: number; currency: string; status: string }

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
  const { data, error, loading, reload } = useFetch<{ items: Item[] }>('/api/my/listings/stock');
  const [term, setTerm] = useState('');
  const [view, setView] = useState('all');
  const [qty, setQty] = useState<Record<string, string>>({});

  const items = useMemo(() => {
    const t = term.trim().toLowerCase();
    return (data?.items ?? []).filter((i) => {
      if (view === 'live' && i.status !== 'published') return false;
      if (view === 'sold' && i.status !== 'sold') return false;
      if (view === 'low' && !(i.stock_qty != null && i.stock_qty <= 5)) return false;
      return !t || i.title.toLowerCase().includes(t) || (i.sku ?? '').toLowerCase().includes(t) || (i.stock_location ?? '').toLowerCase().includes(t);
    });
  }, [data, term, view]);

  const units = items.reduce((n, i) => n + (i.stock_qty ?? 0), 0);

  const saveQty = async (i: Item) => {
    const raw = qty[i.id];
    if (raw === undefined || raw === String(i.stock_qty ?? '')) return;
    if (raw === '') return setQty((q) => { const n = { ...q }; delete n[i.id]; return n; });
    try {
      await api.post(`/api/my/listings/${i.id}/stock`, { stock_qty: Number(raw) });
      toast('Stock updated');
      reload();
    } catch (e) { toast(errMsg(e), 'error'); }
  };

  const rows = () => items.map((i) => [i.title, i.sku ?? '', i.stock_location ?? '', i.stock_qty ?? '', i.price, i.currency, i.status]);
  const download = () => {
    const head = ['Name', 'SKU / HS code', 'Location', 'Quantity in stock', 'Price', 'Currency', 'Status'];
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
    const body = items.map((i, k) => `<tr><td>${k + 1}</td><td>${esc(i.title)}</td><td>${esc(i.sku ?? '')}</td><td>${esc(i.stock_location ?? '')}</td><td class="n">${i.stock_qty ?? ''}</td><td class="n">${esc(money(i.price, i.currency))}</td><td>${esc(i.status.replace('_', ' '))}</td></tr>`).join('');
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Stock list</title><style>
      body{font-family:system-ui,Arial,sans-serif;margin:24px;color:#111}h1{font-size:20px;margin:0 0 4px}p{margin:0 0 14px;color:#555;font-size:13px}
      table{width:100%;border-collapse:collapse;font-size:13px}th,td{border:1px solid #ccc;padding:6px 8px;text-align:left}th{background:#f3f3f3}.n{text-align:right}
    </style></head><body><h1>Stock list</h1><p>${new Date().toLocaleDateString('en-CA')} · ${items.length} items · ${units} units</p>
    <table><thead><tr><th>#</th><th>Name</th><th>SKU / HS code</th><th>Location</th><th>Qty</th><th>Price</th><th>Status</th></tr></thead><tbody>${body}</tbody></table>
    <script>window.onload=function(){window.print()}<\/script></body></html>`);
    w.document.close();
  };

  return (
    <div>
      <PageHeader title="My stock" subtitle="Search by name, SKU / HS code or location, update quantities, then print or download your stock list."
        actions={<div className="flex gap-2"><Button variant="outline" onClick={download} disabled={!items.length}><Download size={16} /> Download</Button><Button variant="outline" onClick={print} disabled={!items.length}><Printer size={16} /> Print</Button></div>} />
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <SearchIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <Input className="pl-9" value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search by name, SKU / HS code or location" aria-label="Search stock" />
        </div>
        <Select value={view} onChange={(e) => setView(e.target.value)} className="w-full sm:w-48" aria-label="Filter">
          <option value="all">All items</option>
          <option value="live">Live only</option>
          <option value="sold">Sold only</option>
          <option value="low">Low stock (5 or less)</option>
        </Select>
      </div>
      {error ? <ErrorState error={error} retry={reload} /> : loading ? <RowsSkeleton /> : items.length === 0 ? (
        <div className="card"><EmptyState title={term || view !== 'all' ? 'No items match' : 'No stock yet'} body={term || view !== 'all' ? 'Try a different search or filter.' : 'Add a quantity and location when you create or edit a listing and it appears here.'} /></div>
      ) : (
        <>
          <p className="text-sm text-muted mb-2">{items.length} items · {units.toLocaleString()} units in stock</p>
          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-stone-50 text-left text-muted"><tr>
                <th className="px-4 py-3">Name</th><th className="px-4 py-3">SKU / HS code</th><th className="px-4 py-3">Location</th><th className="px-4 py-3 w-28">Qty</th><th className="px-4 py-3">Price</th><th className="px-4 py-3">Status</th>
              </tr></thead>
              <tbody className="divide-y divide-line">
                {items.map((i) => (
                  <tr key={i.id}>
                    <td className="px-4 py-3 min-w-[200px] break-words">{i.title}</td>
                    <td className="px-4 py-3 whitespace-nowrap">{i.sku || <span className="text-muted">—</span>}</td>
                    <td className="px-4 py-3">{i.stock_location || <span className="text-muted">—</span>}</td>
                    <td className="px-4 py-2">
                      <Input inputMode="numeric" aria-label={`Quantity for ${i.title}`} className="w-24" value={qty[i.id] ?? (i.stock_qty == null ? '' : String(i.stock_qty))} placeholder="—"
                        onChange={(e) => setQty({ ...qty, [i.id]: e.target.value.replace(/\D/g, '').slice(0, 7) })} onBlur={() => saveQty(i)} onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">{money(i.price, i.currency)}</td>
                    <td className="px-4 py-3"><StatusBadge status={i.status} kind="listing" /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
