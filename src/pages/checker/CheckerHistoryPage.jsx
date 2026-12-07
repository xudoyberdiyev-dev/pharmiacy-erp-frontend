import { useMemo, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { useQueries } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, CalendarCheck, Printer, RotateCcw, SearchX } from 'lucide-react';
import { checkerAPI } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { C } from './ui/tokens';
import {
  Button, Chip, SearchField, PageHeader, KpiStrip, StateCard, ErrorCard, StaleBanner, Skel,
  fTime, fDate, dayKey,
} from './ui/kit';

// ─────────────────────────────────────────────────────────────────────────
// Tarix — tekshiruvi yakunlangan buyurtmalar, Asia/Tashkent sanasi bo'yicha.
// Backend kunni server vaqt zonasida kesadi, shuning uchun tanlangan kun va
// undan oldingi kun so'raladi va natija Toshkent sanasi bo'yicha filtrlanadi.
// ─────────────────────────────────────────────────────────────────────────

const COLS = 'minmax(0,1.6fr) minmax(0,1fr) minmax(0,1.2fr) 110px 140px 150px';
const todayKey = () => dayKey(Date.now());
const shiftDay = (key, n) => {
  const d = new Date(`${key}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const hasStickers = (o) => Array.isArray(o.boxBreakdown) && o.boxBreakdown.some((b) => b && b.count > 0);
// Qaytarilgandan keyin qayta yuborilganda backend checkingDeadline'ni checkingDoneAt ga tenglaydi
const wasResubmitted = (o) => !!o.checkingDeadline && !!o.checkingDoneAt && new Date(o.checkingDeadline).getTime() === new Date(o.checkingDoneAt).getTime();

function resultOf(o) {
  if (wasResubmitted(o)) return { tone: 'warning', icon: RotateCcw, label: 'Qaytarilgan', late: false };
  if (o.isLate) return { tone: 'danger', label: `${o.diffMins} daq kech`, late: true };
  return { tone: 'success', label: "O'z vaqtida", late: false };
}

export default function CheckerHistoryPage() {
  const { contentW } = useOutletContext();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [date, setDate] = useState(todayKey());
  const [search, setSearch] = useState('');
  const [manual, setManual] = useState(false);
  const today = todayKey();

  const qs = useQueries({
    queries: [date, shiftDay(date, -1)].map((d) => ({
      queryKey: ['checker-history', d],
      queryFn: () => checkerAPI.getHistory({ date: d }),
      staleTime: 30000,
    })),
  });
  const isLoading = qs.some((q) => q.isLoading);
  const isFetching = qs.some((q) => q.isFetching);
  const errQ = qs.find((q) => q.isError);
  const hasData = qs.every((q) => q.data);
  const hardError = !!errQ && !hasData;
  const stale = !!errQ && hasData;
  const dataUpdatedAt = Math.min(...qs.map((q) => q.dataUpdatedAt || 0));

  const orders = useMemo(() => {
    const seen = new Set();
    const out = [];
    qs.forEach((q) => (q.data?.data?.data || []).forEach((o) => {
      if (seen.has(o.id) || !o.checkingDoneAt || dayKey(o.checkingDoneAt) !== date) return;
      seen.add(o.id); out.push(o);
    }));
    return out.sort((a, b) => new Date(b.checkingDoneAt) - new Date(a.checkingDoneAt));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qs[0].data, qs[1].data, date]);

  const counted = orders.filter((o) => !wasResubmitted(o));
  const late = counted.filter((o) => o.isLate);
  const avgLate = late.length ? Math.round(late.reduce((s, o) => s + (o.diffMins || 0), 0) / late.length) : 0;

  const needle = search.trim().toLowerCase();
  const rows = orders.filter((o) => !needle || String(o.invoiceNumber || '').toLowerCase().includes(needle) || (o.client?.orgName || '').toLowerCase().includes(needle));

  const refresh = async () => { setManual(true); try { await Promise.all(qs.map((q) => q.refetch())); } finally { setManual(false); } };
  const relogin = () => { logout(); navigate('/login'); };
  const reprint = (o) => navigate(`/checker/print/${o.id}`);

  const meta = manual || (isFetching && !isLoading) ? 'Yangilanmoqda…'
    : isLoading ? 'Yuklanmoqda…'
      : hardError ? `So'nggi urinish ${fTime(errQ.errorUpdatedAt || Date.now(), true)}`
        : `${orders.length} ta buyurtma · Yangilandi ${fTime(dataUpdatedAt, true)}`;

  const useTable = contentW >= 980;

  return (
    <>
      <PageHeader title="Tarix" subtitle="Tekshiruvi yakunlangan buyurtmalar (Asia/Tashkent vaqti)" meta={meta} onRefresh={refresh} refreshing={manual} />

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div role="group" aria-label="Sana" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button type="button" className="ck-ib bordered" aria-label="Oldingi kun" title="Oldingi kun" onClick={() => setDate(shiftDay(date, -1))}><ChevronLeft size={18} /></button>
          <input
            type="date" className="ck-in" aria-label="Sana (Asia/Tashkent)" value={date} max={today}
            onChange={(e) => { if (e.target.value) setDate(e.target.value > today ? today : e.target.value); }}
            style={{ width: 160 }}
          />
          <button type="button" className="ck-ib bordered" aria-label="Keyingi kun" title="Keyingi kun" disabled={date >= today} onClick={() => setDate(shiftDay(date, 1))}><ChevronRight size={18} /></button>
          {date !== today && <Button variant="ghost" onClick={() => setDate(today)} style={{ padding: '0 12px' }}>Bugun</Button>}
        </div>
        <SearchField value={search} onChange={setSearch} style={{ marginLeft: 'auto' }} />
      </div>

      {isLoading && <LoadingTable />}
      {hardError && <ErrorCard error={errQ.error} endpoint="/checker/orders/history" onRetry={refresh} onRelogin={relogin} />}

      {!isLoading && !hardError && (
        <>
          {stale && <StaleBanner at={dataUpdatedAt} onRetry={refresh} />}
          <KpiStrip min={170} items={[
            { label: 'Jami yakunlangan', value: orders.length },
            { label: "O'z vaqtida", value: counted.length - late.length, color: counted.length - late.length ? C.success.text : C.ink },
            { label: 'Kechikkan', value: late.length, color: late.length ? C.danger.text : C.ink },
            { label: "O'rtacha kechikish", value: `${avgLate} daq` },
          ]} />

          {orders.length === 0 && (
            <StateCard icon={CalendarCheck} title="Bu sanada yakunlangan buyurtma yo'q" text="Boshqa sanani tanlang yoki faktura raqami bo'yicha qidiring." />
          )}
          {orders.length > 0 && rows.length === 0 && (
            <StateCard icon={SearchX} pad="48px 24px" title="Mos buyurtma topilmadi" text="Qidiruv shartini o'zgartiring."
              action={<Button variant="sec" onClick={() => setSearch('')}>Qidiruvni tozalash</Button>} />
          )}

          {rows.length > 0 && useTable && (
            <div role="table" aria-label={`Tarix, ${fDate(`${date}T12:00:00+05:00`)}`} style={{ background: '#fff', border: `1px solid ${C.line}`, borderRadius: 10, overflow: 'hidden' }}>
              <div role="row" style={{ display: 'grid', gap: 16, padding: '10px 20px', background: C.headBg, borderBottom: `1px solid ${C.line}`, fontSize: 12, fontWeight: 600, color: C.muted, gridTemplateColumns: COLS }}>
                <span role="columnheader">Faktura · Mijoz</span><span role="columnheader">Picker · Marker</span><span role="columnheader">Qutilar</span>
                <span role="columnheader">Yakunlandi</span><span role="columnheader">Natija</span><span role="columnheader" aria-label="Amal" />
              </div>
              {rows.map((o) => {
                const r = resultOf(o);
                return (
                  <div key={o.id} role="row" className="ck-row" style={{ display: 'grid', gap: 16, alignItems: 'center', padding: '14px 20px', borderBottom: `1px solid ${C.lineInner}`, gridTemplateColumns: COLS }}>
                    <div role="cell" style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                      <span className="tnum" style={{ fontSize: 15, fontWeight: 600 }}>{o.invoiceNumber}</span>
                      <span className="ck-ell" style={{ fontSize: 14, color: C.ink2 }}>{o.client?.orgName || '—'}</span>
                    </div>
                    <div role="cell" style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: 13, minWidth: 0 }}>
                      <span className="ck-ell"><span style={{ color: C.muted }}>P</span> {o.assignedPicker?.fullName || '—'}</span>
                      <span className="ck-ell"><span style={{ color: C.muted }}>M</span> {o.marker?.fullName || '—'}</span>
                    </div>
                    <div role="cell" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minWidth: 0 }}>
                      <span className="tnum" style={{ fontSize: 14, fontWeight: 500 }}>{o.boxCount ? `${o.boxCount} ta` : '—'}</span>
                      {hasStickers(o) ? <Chip tone="neutral" icon={Printer}>Stiker bilan</Chip> : <Chip tone="neutral">Stikersiz</Chip>}
                    </div>
                    <div role="cell" className="tnum" style={{ display: 'flex', flexDirection: 'column', fontSize: 13 }}>
                      <span style={{ fontWeight: 500 }}>{fTime(o.checkingDoneAt)}</span>
                      <span style={{ color: C.muted }}>Muddat {fTime(o.checkingDeadline)}</span>
                    </div>
                    <div role="cell"><Chip tone={r.tone} icon={r.icon}>{r.label}</Chip></div>
                    <div role="cell" style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      {hasStickers(o) && <Button variant="sec" icon={Printer} onClick={() => reprint(o)} style={{ width: '100%', padding: '0 12px' }}>Qayta chop etish</Button>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {rows.length > 0 && !useTable && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))', gap: 12 }}>
              {rows.map((o) => {
                const r = resultOf(o);
                return (
                  <article key={o.id} style={{ background: '#fff', border: `1px solid ${C.line}`, borderRadius: 10, padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
                      <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                        <span className="tnum" style={{ fontSize: 16, fontWeight: 600 }}>{o.invoiceNumber}</span>
                        <span style={{ fontSize: 14, color: C.ink2 }}>{o.client?.orgName || '—'}</span>
                      </div>
                      <Chip tone={r.tone} icon={r.icon}>{r.label}</Chip>
                    </div>
                    <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: '10px 16px', fontSize: 13 }}>
                      <div><dt style={{ color: C.muted, fontSize: 12 }}>Picker</dt><dd style={{ margin: 0 }}>{o.assignedPicker?.fullName || '—'}</dd></div>
                      <div><dt style={{ color: C.muted, fontSize: 12 }}>Marker</dt><dd style={{ margin: 0 }}>{o.marker?.fullName || '—'}</dd></div>
                      <div><dt style={{ color: C.muted, fontSize: 12 }}>Yakunlandi</dt><dd className="tnum" style={{ margin: 0 }}>{fTime(o.checkingDoneAt)} <span style={{ color: C.muted }}>· muddat {fTime(o.checkingDeadline)}</span></dd></div>
                      <div><dt style={{ color: C.muted, fontSize: 12 }}>Qutilar</dt><dd className="tnum" style={{ margin: 0 }}>{o.boxCount ? `${o.boxCount} ta` : '—'} · {hasStickers(o) ? 'Stiker bilan' : 'Stikersiz'}</dd></div>
                    </dl>
                    {hasStickers(o) && <Button variant="sec" h={44} icon={Printer} onClick={() => reprint(o)}>Stikerlarni qayta chop etish</Button>}
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </>
  );
}

function LoadingTable() {
  return (
    <div aria-busy="true" aria-label="Yuklanmoqda" className="ck-skel" style={{ background: '#fff', border: `1px solid ${C.line}`, borderRadius: 10, overflow: 'hidden' }}>
      <div style={{ display: 'grid', gap: 16, padding: '12px 20px', background: C.headBg, borderBottom: `1px solid ${C.line}`, gridTemplateColumns: COLS }}>
        <Skel w="60%" bg={C.skel1} /><Skel w="40%" bg={C.skel1} /><Skel w="50%" bg={C.skel1} /><Skel w="50%" bg={C.skel1} /><Skel w="50%" bg={C.skel1} /><span />
      </div>
      {['55%', '70%', '45%', '62%', '50%', '66%'].map((a, i) => (
        <div key={i} style={{ display: 'grid', gap: 16, alignItems: 'center', padding: '16px 20px', borderBottom: `1px solid ${C.lineInner}`, gridTemplateColumns: COLS }}>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><Skel w={a} h={12} /><Skel w="70%" bg={C.skel3} /></span>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><Skel w="60%" /><Skel w="45%" bg={C.skel3} /></span>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><Skel w="55%" /><Skel w="60%" bg={C.skel3} /></span>
          <Skel w="50%" h={12} /><Skel w="55%" h={12} /><Skel h={40} r={8} />
        </div>
      ))}
    </div>
  );
}
