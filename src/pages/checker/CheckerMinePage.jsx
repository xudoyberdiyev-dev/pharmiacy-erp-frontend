import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardCheck, FileSpreadsheet, MessageSquareWarning, RotateCcw, Undo2, Ellipsis, PackageCheck, SearchX, RefreshCw } from 'lucide-react';
import { checkerAPI } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { C, MONO, SHADOW } from './ui/tokens';
import {
  Button, Chip, SearchField, Segmented, SortSelect, PageHeader, KpiStrip, StateCard, ErrorCard, StaleBanner, Skel,
  fTime, fSum, initials, fileUrl, useNow,
} from './ui/kit';
import { mineState, ST_CHIP, timerOf } from './mineUtils';
import { VerifyModal, ReturnModal, EtirozModal } from './MineModals';

// ─────────────────────────────────────────────────────────────────────────
// Mening buyurtmalarim — qabul qilingan va tekshiruvdagi buyurtmalar.
// Hujjatchi qaytargan buyurtma ham shu ro'yxatga keladi (backend getMine),
// u uchun taymer o'rniga "Vaqt hisoblanmaydi" bloki va Qaytganlarga havola.
// ─────────────────────────────────────────────────────────────────────────

const dl = (d) => (d ? new Date(d).getTime() : Infinity);

export default function CheckerMinePage() {
  const { contentW, isMobile, vw } = useOutletContext();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { logout } = useAuth();
  const now = useNow(1000);

  const q = useQuery({ queryKey: ['checker-mine'], queryFn: checkerAPI.getMine, refetchInterval: 15000 });
  const all = useMemo(() => q.data?.data?.data || [], [q.data]);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('deadline');
  const [hidden, setHidden] = useState({});
  const [menuFor, setMenuFor] = useState(null);
  const [modal, setModal] = useState(null); // { type: 'verify'|'return'|'etiroz', id, dest? }
  const [manual, setManual] = useState(false);

  useEffect(() => {
    if (!menuFor) return undefined;
    const onDown = (e) => { if (!e.target.closest('[data-card-menu]')) setMenuFor(null); };
    const onKey = (e) => { if (e.key === 'Escape') setMenuFor(null); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [menuFor]);

  const visible = all.filter((o) => !hidden[o.id]);
  const cnt = { normal: 0, approaching: 0, overdue: 0 };
  visible.forEach((o) => { const s = mineState(o, now); if (cnt[s] != null) cnt[s] += 1; });
  const needle = search.trim().toLowerCase();
  let rows = visible.filter((o) => (filter === 'all' || mineState(o, now) === filter)
    && (!needle || String(o.invoiceNumber || '').toLowerCase().includes(needle) || (o.client?.orgName || '').toLowerCase().includes(needle)));
  if (sort === 'deadline') rows = rows.slice().sort((a, b) => (a.returnedToCheckingAt ? 1 : 0) - (b.returnedToCheckingAt ? 1 : 0) || dl(a.checkingDeadline) - dl(b.checkingDeadline));

  const modalOrder = modal ? all.find((o) => o.id === modal.id) : null;

  const refresh = async () => { setManual(true); try { await q.refetch(); } finally { setManual(false); } };
  const relogin = () => { logout(); navigate('/login'); };
  const invalidateAll = () => ['checker-mine', 'checker-available', 'checker-returned', 'checker-etirozli', 'checker-etirozlar-sent'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  const done = (remove) => {
    if (remove && modal) setHidden((h) => ({ ...h, [modal.id]: true }));
    setModal(null);
    invalidateAll();
  };
  const forceRefresh = () => { setModal(null); invalidateAll(); };
  const open = (type, o, dest) => { setMenuFor(null); setModal({ type, id: o.id, dest }); };

  const stale = !!q.data && q.isError;
  const hardError = q.isError && !q.data;
  const meta = manual || (q.isFetching && !q.isLoading) ? 'Yangilanmoqda…'
    : q.isLoading ? 'Yuklanmoqda…'
      : hardError ? `So'nggi urinish ${fTime(q.errorUpdatedAt || Date.now(), true)}`
        : `${visible.length} ta faol · Yangilandi ${fTime(q.dataUpdatedAt, true)}`;

  const cols = contentW >= 1000 ? 'minmax(190px,1.3fr) minmax(170px,1fr) minmax(180px,1fr) minmax(220px,1fr)' : contentW >= 600 ? 'minmax(0,1fr) minmax(0,1fr)' : 'minmax(0,1fr)';
  const inline = contentW >= 760;

  return (
    <>
      <PageHeader title="Mening buyurtmalarim" subtitle="Qabul qilingan va tekshiruv jarayonidagi buyurtmalar" meta={meta} onRefresh={refresh} refreshing={manual} />

      {q.isLoading && <LoadingCards cols={cols} />}
      {hardError && <ErrorCard error={q.error} endpoint="/checker/orders/mine" onRetry={refresh} onRelogin={relogin} />}

      {!q.isLoading && !hardError && visible.length === 0 && (
        <StateCard icon={PackageCheck} title="Hozircha buyurtmalar yo'q" text="Yangi buyurtma qabul qilganingizda u shu yerda ko'rinadi." action={<Button variant="sec" icon={RefreshCw} loading={manual} loadingLabel="Yangilanmoqda" onClick={refresh}>Yangilash</Button>} />
      )}

      {!q.isLoading && !hardError && visible.length > 0 && (
        <>
          {stale && <StaleBanner at={q.dataUpdatedAt} onRetry={refresh} />}
          <KpiStrip items={[
            { label: 'Faol buyurtmalar', value: visible.length },
            { label: 'Muddat yaqinlashmoqda', value: cnt.approaching, color: cnt.approaching ? C.warning.text : C.ink },
            { label: 'Kechikkan', value: cnt.overdue, color: cnt.overdue ? C.danger.text : C.ink },
          ]} />

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <SearchField value={search} onChange={setSearch} />
            <Segmented label="Filtr" value={filter} onChange={setFilter} options={[
              { value: 'all', label: 'Barchasi', count: visible.length },
              { value: 'normal', label: 'Jarayonda', count: cnt.normal },
              { value: 'approaching', label: 'Muddat yaqin', count: cnt.approaching },
              { value: 'overdue', label: 'Kechikkan', count: cnt.overdue },
            ]} />
            <SortSelect value={sort} onChange={setSort} options={[['deadline', 'Muddati yaqini birinchi'], ['server', 'Server tartibi']]} />
          </div>

          {rows.length === 0 && (
            <StateCard icon={SearchX} pad="48px 24px" title="Mos buyurtma topilmadi" text="Qidiruv yoki filtr shartlarini o'zgartiring."
              action={<Button variant="sec" onClick={() => { setSearch(''); setFilter('all'); }}>Filtrlarni tozalash</Button>} />
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {rows.map((o) => (
              <MineCard
                key={o.id} o={o} now={now} cols={cols} inline={inline}
                menuOpen={menuFor === o.id} onMenu={() => setMenuFor((m) => (m === o.id ? null : o.id))}
                onVerify={() => open('verify', o)} onRetM={() => open('return', o, 'marking')} onRetP={() => open('return', o, 'picking')} onEtiroz={() => open('etiroz', o)}
              />
            ))}
          </div>
        </>
      )}

      {modal && modalOrder && modal.type === 'verify' && (
        <VerifyModal order={modalOrder} now={now} mobile={isMobile} wide={vw >= 900} onClose={() => setModal(null)} onDone={() => done(true)} onRefreshList={forceRefresh} />
      )}
      {modal && modalOrder && modal.type === 'return' && (
        <ReturnModal order={modalOrder} initialDest={modal.dest} mobile={isMobile} onClose={() => setModal(null)} onDone={() => done(true)} onRefreshList={forceRefresh} />
      )}
      {modal && modalOrder && modal.type === 'etiroz' && (
        <EtirozModal order={modalOrder} mobile={isMobile} onClose={() => setModal(null)} onDone={() => done(false)} onRefreshList={forceRefresh} />
      )}
    </>
  );
}

function Avatar({ name }) {
  return (
    <span aria-hidden="true" style={{ width: 30, height: 30, flex: 'none', borderRadius: 15, background: C.track, color: C.ink3, fontSize: 11, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{initials(name)}</span>
  );
}

function MineCard({ o, now, cols, inline, menuOpen, onMenu, onVerify, onRetM, onRetP, onEtiroz }) {
  const stt = mineState(o, now);
  const chip = ST_CHIP[stt];
  const tm = timerOf(o, now);
  const excel = fileUrl(o.markedExcelUrl);
  const border = stt === 'overdue' ? C.danger.border : stt === 'approaching' ? C.warning.border : C.line;
  const returned = stt === 'returned';
  const actBtn = { height: 40, padding: '0 12px', fontSize: 13, gap: 6, color: C.ink2 };
  const menuBtn = { height: 48, padding: '0 16px', fontWeight: 400 };

  return (
    <article aria-label={o.invoiceNumber} data-card-id={o.id} style={{ background: '#fff', borderRadius: 10, border: `1px solid ${border}` }}>
      <div style={{ display: 'grid', gap: 20, padding: '18px 20px', alignItems: 'start', gridTemplateColumns: cols }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
          <span className="tnum" style={{ fontSize: 19, fontWeight: 600, letterSpacing: '-0.01em', lineHeight: 1.25 }}>{o.invoiceNumber}</span>
          <span style={{ fontSize: 14, color: C.ink2 }}>{o.client?.orgName || '—'}</span>
          <Chip tone={chip[1]} style={{ alignSelf: 'flex-start' }}>{chip[0]}</Chip>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
          {[['Picker', o.assignedPicker?.fullName], ['Marker', o.marker?.fullName]].map(([role, name]) => (
            <div key={role} style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <Avatar name={name} />
              <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, lineHeight: 1.3 }}>
                <span style={{ fontSize: 12, color: C.muted }}>{role}</span>
                <span className="ck-ell" style={{ fontSize: 14 }}>{name || '—'}</span>
              </div>
            </div>
          ))}
        </div>
        <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'auto minmax(0,1fr)', gap: '4px 12px', fontSize: 13, alignContent: 'start' }}>
          <dt style={{ color: C.muted }}>Shartnoma</dt><dd style={{ margin: 0, overflowWrap: 'anywhere' }}>{o.contractNumber || '—'}</dd>
          <dt style={{ color: C.muted }}>Lot</dt><dd style={{ margin: 0, overflowWrap: 'anywhere' }}>{o.lotNumber || '—'}</dd>
          <dt style={{ color: C.muted }}>Summa</dt><dd className="tnum" style={{ margin: 0 }}>{fSum(o.totalAmount)}</dd>
          <dt style={{ color: C.muted }}>Excel</dt>
          <dd style={{ margin: 0 }}>
            {excel
              ? <a className="ck-link" href={excel} target="_blank" rel="noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 500 }}><FileSpreadsheet size={15} aria-hidden="true" />Marking Excel</a>
              : <span style={{ color: C.muted }}>Biriktirilmagan</span>}
          </dd>
        </dl>
        {!returned ? (
          <div role="timer" aria-label={tm.aria} style={{ borderRadius: 8, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 6, border: `1px solid ${tm.t.border}`, background: tm.t.bg }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: tm.t.lc }}>{tm.t.label}</span>
              <span className="tnum" style={{ fontSize: 12, color: C.muted }}>Muddat {fTime(o.checkingDeadline)}</span>
            </div>
            <span className="tnum" style={{ fontFamily: MONO, fontSize: 24, fontWeight: 600, lineHeight: 1.2, color: tm.t.color }}>{tm.text}</span>
            <div style={{ height: 4, borderRadius: 2, background: tm.t.track }}>
              <div style={{ height: 4, borderRadius: 2, width: `${tm.pct}%`, background: tm.t.bar }} />
            </div>
          </div>
        ) : (
          <div style={{ border: `1px solid ${C.warning.border}`, background: C.warning.box, borderRadius: 8, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 4, fontSize: 13, color: C.warning.text }}>
            <span style={{ fontWeight: 600 }}>Vaqt hisoblanmaydi</span>
            <span style={{ overflowWrap: 'anywhere' }}>Hujjatchi qaytargan: «{o.returnReason || "sabab ko'rsatilmagan"}»</span>
            <span>Bu yerda amal bajarilmaydi. Tuzatish va qayta yuborish faqat Qaytganlar sahifasida.</span>
          </div>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', padding: '12px 20px', borderTop: `1px solid ${C.lineInner}`, background: C.footBg, borderRadius: '0 0 10px 10px' }}>
        <span className="tnum" style={{ fontSize: 12, color: C.muted }}>Qabul qilindi {fTime(o.checkingStartedAt)} · Berilgan vaqt {o.checkingDuration ?? '—'} daq</span>
        {!returned && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8, flex: inline ? '0 1 auto' : '1 1 100%' }}>
            {inline ? (
              <>
                <button type="button" className="ck-btn ck-ghost" onClick={onEtiroz} style={actBtn}><MessageSquareWarning size={16} aria-hidden="true" /> E'tiroz bildirish</button>
                <button type="button" className="ck-btn ck-sec" onClick={onRetM} style={actBtn}><RotateCcw size={16} aria-hidden="true" /> Markinga qaytarish</button>
                <button type="button" className="ck-btn ck-sec" onClick={onRetP} style={actBtn}><Undo2 size={16} aria-hidden="true" /> Pikingga qaytarish</button>
              </>
            ) : (
              <div data-card-menu="" style={{ position: 'relative', flex: 'none' }}>
                <button type="button" className="ck-btn ck-sec" aria-haspopup="menu" aria-expanded={menuOpen} aria-label="Boshqa amallar" onClick={onMenu} style={{ width: 44, height: 44, padding: 0, color: C.ink2 }}>
                  <Ellipsis size={18} />
                </button>
                {menuOpen && (
                  <div role="menu" style={{ position: 'absolute', left: 0, bottom: 'calc(100% + 6px)', width: 240, background: '#fff', border: `1px solid ${C.line}`, borderRadius: 10, boxShadow: SHADOW.toast, overflow: 'hidden', zIndex: 20 }}>
                    <button type="button" role="menuitem" className="ck-menuitem" onClick={onRetM} style={menuBtn}><RotateCcw size={16} aria-hidden="true" /> Markinga qaytarish</button>
                    <button type="button" role="menuitem" className="ck-menuitem" onClick={onRetP} style={{ ...menuBtn, borderTop: `1px solid ${C.lineInner}` }}><Undo2 size={16} aria-hidden="true" /> Pikingga qaytarish</button>
                    <button type="button" role="menuitem" className="ck-menuitem" onClick={onEtiroz} style={{ ...menuBtn, borderTop: `1px solid ${C.lineInner}` }}><MessageSquareWarning size={16} aria-hidden="true" /> E'tiroz bildirish</button>
                  </div>
                )}
              </div>
            )}
            <Button h={44} icon={ClipboardCheck} iconSize={17} data-card-primary="" onClick={onVerify} style={{ flex: inline ? '0 0 auto' : '1 1 auto' }}>Tafsilotlar va tasdiqlash</Button>
          </div>
        )}
        {returned && (
          <Link to="/checker/returned" className="ck-btn ck-sec" data-card-primary="" style={{ height: 44, padding: '0 18px', fontSize: 14, fontWeight: 600, flex: inline ? '0 0 auto' : '1 1 auto' }}>
            <RotateCcw size={16} aria-hidden="true" /> Qaytganlarda tuzatish
          </Link>
        )}
      </div>
    </article>
  );
}

function LoadingCards({ cols }) {
  return (
    <div aria-busy="true" aria-label="Yuklanmoqda" className="ck-skel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      {[0, 1, 2].map((i) => (
        <div key={i} style={{ background: '#fff', border: `1px solid ${C.line}`, borderRadius: 10 }}>
          <div style={{ display: 'grid', gap: 20, padding: '18px 20px', gridTemplateColumns: cols }}>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 10 }}><Skel w="50%" h={16} bg={C.skel1} /><Skel w="70%" /><Skel w={90} h={20} r={6} /></span>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 12 }}><Skel w="80%" h={30} r={15} bg={C.skel3} /><Skel w="70%" h={30} r={15} bg={C.skel3} /></span>
            <span style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><Skel w="80%" /><Skel w="60%" /><Skel w="70%" /><Skel w="50%" /></span>
            <Skel h={84} r={8} bg={C.skel3} />
          </div>
          <div style={{ height: 68, borderTop: `1px solid ${C.lineInner}`, background: C.footBg, borderRadius: '0 0 10px 10px' }} />
        </div>
      ))}
    </div>
  );
}
