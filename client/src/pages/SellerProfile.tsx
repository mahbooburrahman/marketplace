import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { BadgeCheck, MapPin, CalendarDays, Flag, CheckCircle2, RotateCcw, Star } from 'lucide-react';
import { api } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { useFetch, usePageMeta } from '../lib/hooks';
import type { ListingCard as L } from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { ListingCard, ListingGrid } from '../components/ListingCard';
import { ReportDialog } from '../components/ReportDialog';
import { Avatar, Button, ConfirmDialog, EmptyState, ErrorState, Field, GridSkeleton, Modal, Textarea, errMsg } from '../components/ui';
import { RatingSummary, StarPicker, Stars } from '../components/Stars';
import { timeAgo } from '../lib/format';

interface Data {
  seller: { id: string; name: string; avatar_url: string | null; location: string | null; bio: string | null; member_since: string; verified: boolean; status: string; active_listings: number; sold_listings: number; rating_avg: number | null; rating_count: number };
  reviews: { id: string; stars: number; comment: string; created_at: string; name: string }[];
  my_rating: { stars: number; comment: string } | null;
  can_rate: boolean;
  listings: L[];
  sold: L[];
}

/** The seller's own grid: each card gets a Mark as sold / Mark as available button. */
function OwnGrid({ items, onChanged }: { items: L[]; onChanged: () => void }) {
  const toast = useToast();
  const [ask, setAsk] = useState<L | null>(null);
  const sold = ask?.status === 'sold';
  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
        {items.map((l) => (
          <div key={l.id} className="flex flex-col gap-2">
            <ListingCard l={l} imageAction={(l.status === 'published' || l.status === 'sold') ? (
              <button type="button" title={l.status === 'sold' ? 'Mark as available' : 'Mark as sold'} aria-label={l.status === 'sold' ? 'Mark as available' : 'Mark as sold'}
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); setAsk(l); }}
                className={`inline-flex items-center gap-1.5 h-9 pl-2.5 pr-3 rounded-full text-[12px] font-bold shadow-lg ring-1 ring-black/10 transition active:scale-95 ${l.status === 'sold' ? 'bg-brand text-white hover:bg-brand-dark' : 'bg-white text-ink hover:bg-stone-50'}`}>
                {l.status === 'sold' ? <><RotateCcw size={16} /> Mark available</> : <><CheckCircle2 size={16} /> Mark sold</>}
              </button>
            ) : undefined} />
          </div>
        ))}
      </div>
      {ask && (
        <ConfirmDialog open onClose={() => setAsk(null)} title={sold ? 'Mark as available?' : 'Mark as sold?'}
          body={sold ? 'Your listing will go live again and buyers can message you.' : 'Buyers will see this item as sold and can no longer message you about it.'}
          confirmLabel={sold ? 'Mark available' : 'Mark sold'}
          onConfirm={async () => {
            try {
              await api.post(`/api/my/listings/${ask.id}/${sold ? 'available' : 'sold'}`);
              toast(sold ? 'Listing is available again' : 'Marked as sold');
              onChanged();
            } catch (e) { toast(errMsg(e), 'error'); }
          }} />
      )}
    </>
  );
}

/** Rate this seller (buyers who have messaged them). */
function RateDialog({ sellerId, mine, open, onClose, onDone }: { sellerId: string; mine: { stars: number; comment: string } | null; open: boolean; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [stars, setStars] = useState(mine?.stars ?? 0);
  const [comment, setComment] = useState(mine?.comment ?? '');
  const [busy, setBusy] = useState(false);
  async function save() {
    if (!stars) { toast('Tap a star to choose your rating.', 'error'); return; }
    setBusy(true);
    try {
      await api.post(`/api/sellers/${sellerId}/rating`, { stars, comment });
      toast('Thanks! Your rating is saved.');
      onClose();
      onDone();
    } catch (e) { toast(errMsg(e), 'error'); } finally { setBusy(false); }
  }
  async function remove() {
    setBusy(true);
    try { await api.del(`/api/sellers/${sellerId}/rating`); toast('Your rating was removed.'); onClose(); onDone(); } catch (e) { toast(errMsg(e), 'error'); } finally { setBusy(false); }
  }
  return (
    <Modal open={open} onClose={onClose} title={mine ? 'Edit your rating' : 'Rate this seller'}
      footer={<>
        {mine && <Button variant="ghost" onClick={remove} disabled={busy}>Remove</Button>}
        <Button onClick={save} loading={busy}>Save rating</Button>
      </>}>
      <div className="space-y-4">
        <StarPicker value={stars} onChange={setStars} />
        <Field label="Comment (optional)" hint="How was the item and the seller? Keep it honest and polite.">
          <Textarea rows={3} value={comment} onChange={(e) => setComment(e.target.value)} maxLength={500} placeholder="e.g. Item as described, quick replies." />
        </Field>
      </div>
    </Modal>
  );
}

export default function SellerProfile() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data, error, loading, reload } = useFetch<Data>(`/api/sellers/${id}`);
  const [tab, setTab] = useState<'active' | 'sold'>('active');
  const [report, setReport] = useState(false);
  const [rate, setRate] = useState(false);
  usePageMeta(data ? `${data.seller.name} — seller` : 'Seller');

  if (loading) return <div className="container-page py-8"><div className="skeleton h-36 mb-6" /><GridSkeleton /></div>;
  if (error || !data) return <div className="container-page py-10"><ErrorState error={error} retry={reload} /></div>;
  const s = data.seller;
  const items = tab === 'active' ? data.listings : data.sold;

  return (
    <div className="container-page py-6">
      <div className="card p-5 sm:p-6 flex flex-col sm:flex-row gap-5 sm:items-center">
        <Avatar name={s.name} src={s.avatar_url} size={88} />
        <div className="flex-1 min-w-0">
          <h1 className="text-2xl font-extrabold flex items-center gap-2">{s.name}{s.verified && <BadgeCheck className="text-brand" size={22} aria-label="Verified seller" />}</h1>
          <p className="text-sm font-semibold text-brand-dark">{s.status}</p>
          <div className="mt-1"><RatingSummary avg={s.rating_avg} count={s.rating_count} size={16} /></div>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
            {s.location && <span className="flex items-center gap-1"><MapPin size={14} /> {s.location}</span>}
            <span className="flex items-center gap-1"><CalendarDays size={14} /> Member since {new Date(s.member_since).toLocaleDateString('en-CA', { month: 'long', year: 'numeric' })}</span>
          </div>
          {s.bio && <p className="mt-3 text-[15px] text-ink-2 max-w-2xl">{s.bio}</p>}
        </div>
        <div className="flex sm:flex-col gap-3 text-center">
          <div className="card px-5 py-3"><p className="text-2xl font-extrabold">{s.active_listings}</p><p className="text-xs text-muted">Active</p></div>
          <div className="card px-5 py-3"><p className="text-2xl font-extrabold">{s.sold_listings}</p><p className="text-xs text-muted">Sold</p></div>
        </div>
      </div>

      <div className="flex items-center justify-between mt-8 mb-4">
        <div className="flex gap-2" role="tablist">
          <button role="tab" aria-selected={tab === 'active'} className={`chip ${tab === 'active' ? 'chip-active' : ''}`} onClick={() => setTab('active')}>Active listings</button>
          <button role="tab" aria-selected={tab === 'sold'} className={`chip ${tab === 'sold' ? 'chip-active' : ''}`} onClick={() => setTab('sold')}>Sold</button>
        </div>
        {user && user.id !== s.id && <Button variant="ghost" size="sm" onClick={() => setReport(true)}><Flag size={15} /> Report seller</Button>}
      </div>
      {items.length ? (user?.id === s.id ? <OwnGrid items={items} onChanged={reload} /> : <ListingGrid items={items} />) : <div className="card"><EmptyState title={tab === 'active' ? 'No active listings' : 'Nothing sold yet'} /></div>}
      <section className="mt-10" aria-labelledby="reviews-h">
        <div className="flex items-center justify-between gap-3 mb-3">
          <h2 id="reviews-h" className="text-xl font-extrabold">Buyer ratings</h2>
          {data.can_rate && <Button size="sm" onClick={() => setRate(true)}><Star size={15} /> {data.my_rating ? 'Edit your rating' : 'Rate this seller'}</Button>}
        </div>
        {data.reviews.length ? (
          <ul className="space-y-3">
            {data.reviews.map((r) => (
              <li key={r.id} className="card p-4">
                <div className="flex items-center gap-2 flex-wrap">
                  <Stars value={r.stars} size={15} />
                  <span className="text-sm font-semibold">{r.name}</span>
                  <span className="text-xs text-muted">· {timeAgo(r.created_at)}</span>
                </div>
                {r.comment && <p className="mt-1.5 text-[15px] text-ink-2 whitespace-pre-line break-words">{r.comment}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <div className="card"><EmptyState title="No ratings yet" /></div>
        )}
        {user && user.id !== s.id && !data.can_rate && <p className="mt-3 text-xs text-muted">You can rate this seller after you message them about an item.</p>}
      </section>
      {data.can_rate && <RateDialog key={String(rate)} sellerId={s.id} mine={data.my_rating} open={rate} onClose={() => setRate(false)} onDone={reload} />}
      <ReportDialog open={report} onClose={() => setReport(false)} targetType="user" targetId={s.id} label="seller" />
    </div>
  );
}
