import { useMemo, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FileSpreadsheet, Inbox, SearchX, RefreshCw } from 'lucide-react';
import { checkerAPI } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { C } from './ui/tokens';
import {
  Button, Chip, SearchField, Segmented, SortSelect, PageHeader, KpiStrip, StateCard, ErrorCard, StaleBanner, Skel, Spinner,
  ckToast, errorKind, fTime, fDate, fWait, fileUrl, useNow,
} from './ui/kit';

// ─────────────────────────────────────────────────────────────────────────
// Mavjud buyurtmalar — Marker topshirgan, hali hech bir Checker olmagan
// buyurtmalar navbati. ≥980px jadval, undan torda kartalar.
// ─────────────────────────────────────────────────────────────────────────

const COLS = 'minmax(200px,1.6fr) minmax(140px,1fr) minmax(170px,1.2fr) 110px 140px 150px';
const URG = {
  warning: ['Tezkor', 'warning', C.warning.text],
  critical: ['Shoshilinch', 'danger', C.danger.text],
  overdue: ["Muddati o'tdi", 'dangerSolid', C.danger.text],
};
const ts = (d) => (d ? new Date(d).getTime() : 0);

export default function CheckerAvailablePage() {
  const { contentW } = useOutletContext();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { logout } = useAuth();
  const now = useNow(30000);

  const q = useQuery({ queryKey: ['checker-available'], queryFn: checkerAPI.getAvailable, refetchInterval: 10000 });
  const all = useMemo(() => q.data?.data?.data || [], [q.data]);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [sort, setSort] = useState('oldest');
  const [acc, setAcc] = useState({}); // id → 'pending' | 'conflict'
  const [hidden, setHidden] = useState({}); // muvaffaqiyatli qabul qilinganlar (refetchgacha)
  // Boshqa Checker olgan buyurtma serverdan yo'qolsa ham, xabar o'qilishi uchun
  // qator bir necha soniya "Boshqa Checker qabul qilgan" holatida qoladi.
  const [conflicts, setConflicts] = useState({});
  const [manual, setManual] = useState(false);

  const visible = all.filter((o) => !hidden[o.id]);
  const ghosts = Object.values(conflicts).filter((c) => !all.some((o) => o.id === c.id));
  const urgentAll = visible.filter((o) => o.urgency && o.urgency !== 'normal');
  const needle = search.trim().toLowerCase();
  let rows = [...visible, ...ghosts].filter((o) => (filter === 'all' || (o.urgency && o.urgency !== 'normal'))
    && (!needle || String(o.invoiceNumber || '').toLowerCase().includes(needle) || (o.client?.orgName || '').toLowerCase().includes(needle)));
  if (sort === 'oldest') rows = rows.slice().sort((a, b) => ts(a.markingDoneAt) - ts(b.markingDoneAt));

  const oldest = visible.reduce((a, o) => (!a || ts(o.markingDoneAt) < ts(a.markingDoneAt) ? o : a), null);

  const refresh = async () => { setManual(true); try { await q.refetch(); } finally { setManual(false); } };
  const relogin = () => { logout(); navigate('/login'); };

  const accept = async (o) => {
    if (acc[o.id]) return;
    setAcc((s) => ({ ...s, [o.id]: 'pending' }));
    try {
      await checkerAPI.accept(o.id);
      setAcc((s) => { const n = { ...s }; delete n[o.id]; return n; });
      setHidden((s) => ({ ...s, [o.id]: true }));
      ckToast.ok(`${o.invoiceNumber} qabul qilindi. Tekshirish vaqti boshlandi.`, { label: 'Ochish', onClick: () => navigate('/checker/mine') });
      qc.invalidateQueries({ queryKey: ['checker-available'] });
      qc.invalidateQueries({ queryKey: ['checker-mine'] });
    } catch (e) {
      const k = errorKind(e);
      if (k === 'conflict') {
        setAcc((s) => ({ ...s, [o.id]: 'conflict' }));
        setConflicts((s) => ({ ...s, [o.id]: o }));
        setTimeout(() => {
          setConflicts((s) => { const n = { ...s }; delete n[o.id]; return n; });
          setAcc((s) => { if (s[o.id] !== 'conflict') return s; const n = { ...s }; delete n[o.id]; return n; });
        }, 6000);
        qc.invalidateQueries({ queryKey: ['checker-available'] });
        return;
      }
      setAcc((s) => { const n = { ...s }; delete n[o.id]; return n; });
      if (k === 'auth') ckToast.err('Sessiya muddati tugagan. Tizimga qaytadan kiring.');
      else if (k === 'network') ckToast.err(`${o.invoiceNumber} qabul qilinmadi: serverga ulanib bo'lmadi. Qayta urinib ko'ring.`);
      else if (k === 'timeout') ckToast.err(`${o.invoiceNumber}: server javob bermadi. Ro'yxatni yangilab, holatini tekshiring.`);
      else ckToast.err(`${o.invoiceNumber} qabul qilinmadi: serverda xatolik. Qayta urinib ko'ring.`);
    }
  };

  const stale = !!q.data && q.isError;
  const hardError = q.isError && !q.data;
  const meta = manual || (q.isFetching && !q.isLoading) ? 'Yangilanmoqda…'
    : q.isLoading ? 'Yuklanmoqda…'
      : hardError ? `So'nggi urinish ${fTime(q.errorUpdatedAt || Date.now(), true)}`
        : `${visible.length} ta buyurtma · ${stale ? 'Oxirgi muvaffaqiyatli yangilash' : 'Yangilandi'} ${fTime(q.dataUpdatedAt, true)}`;

  const useTable = contentW >= 980;

  return (
    <>
      <PageHeader title="Mavjud buyurtmalar" subtitle="Tekshirish uchun navbatda turgan buyurtmalar" meta={meta} onRefresh={refresh} refreshing={manual} />

      {q.isLoading && <LoadingTable useTable={useTable} />}
      {hardError && <ErrorCard error={q.error} endpoint="/checker/orders/available" onRetry={refresh} onRelogin={relogin} />}

      {!q.isLoading && !hardError && visible.length === 0 && (
        <StateCard icon={Inbox} title="Navbatda buyurtmalar yo'q" text="Hozircha tekshirish uchun yangi buyurtma mavjud emas." action={<Button variant="sec" icon={RefreshCw} loading={manual} loadingLabel="Yangilanmoqda" onClick={refresh}>Yangilash</Button>} />
      )}

      {!q.isLoading && !hardError && visible.length > 0 && (
        <>
          {stale && <StaleBanner at={q.dataUpdatedAt} onRetry={refresh} />}

          <KpiStrip items={[
            { label: 'Jami navbatda', value: visible.length },
            { label: 'Eng uzoq kutayotgan', value: oldest ? fWait(now - ts(oldest.markingDoneAt)) : '—', extra: oldest?.invoiceNumber },
            { label: 'Shoshilinch', value: urgentAll.length, color: urgentAll.length ? C.danger.text : C.ink, extra: <span style={{ color: C.muted, fontWeight: 400 }}>backend urgency bo'yicha</span> },
          ]} />

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <SearchField value={search} onChange={setSearch} />
            <Segmented label="Filtr" value={filter} onChange={setFilter} options={[
              { value: 'all', label: 'Barchasi', count: visible.length },
              { value: 'urgent', label: 'Shoshilinch', count: urgentAll.length },
            ]} />
            <SortSelect value={sort} onChange={setSort} options={[['oldest', 'Eng eskisi birinchi'], ['server', 'Server tartibi']]} />
          </div>

          {rows.length === 0 && (
            <StateCard icon={SearchX} pad="48px 24px" title="Mos buyurtma topilmadi" text="Qidiruv yoki filtr shartlarini o'zgartiring."
              action={<Button variant="sec" onClick={() => { setSearch(''); setFilter('all'); }}>Filtrlarni tozalash</Button>} />
          )}

          {rows.length > 0 && useTable && (
            <div role="table" aria-label="Mavjud buyurtmalar" style={{ background: '#fff', border: `1px solid ${C.line}`, borderRadius: 10, overflow: 'hidden' }}>
              <div role="row" style={{ display: 'grid', gap: 16, padding: '10px 20px', background: C.headBg, borderBottom: `1px solid ${C.line}`, fontSize: 12, fontWeight: 600, color: C.muted, gridTemplateColumns: COLS }}>
                <span role="columnheader">Faktura · Mijoz</span><span role="columnheader">Hujjatlar</span><span role="columnheader">Picker · Marker</span>
                <span role="columnheader">Marker topshirdi</span><span role="columnheader">Kutmoqda</span><span role="columnheader" aria-label="Amal" />
              </div>
              {rows.map((o) => <TableRow key={o.id} o={o} st={acc[o.id]} now={now} onAccept={() => accept(o)} />)}
            </div>
          )}

          {rows.length > 0 && !useTable && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))', gap: 12 }}>
              {rows.map((o) => <OrderCard key={o.id} o={o} st={acc[o.id]} now={now} onAccept={() => accept(o)} />)}
            </div>
          )}
        </>
      )}
    </>
  );
}

function rowInfo(o, now) {
  const u = URG[o.urgency];
  return {
    u,
    wait: fWait(now - ts(o.markingDoneAt)),
    waitColor: u ? u[2] : C.ink,
    excel: fileUrl(o.markedExcelUrl),
  };
}

function UrgencyChip({ u }) {
  return u ? <Chip tone={u[1]}>{u[0]}</Chip> : null;
}

function TableRow({ o, st, now, onAccept }) {
  const { u, wait, waitColor, excel } = rowInfo(o, now);
  return (
    <div role="row" className="ck-row" style={{ display: 'grid', gap: 16, alignItems: 'center', padding: '14px 20px', borderBottom: `1px solid ${C.lineInner}`, transition: 'opacity 150ms ease', gridTemplateColumns: COLS, opacity: st === 'conflict' ? 0.6 : 1, background: st === 'conflict' ? '#FAFBFC' : undefined }}>
      <div role="cell" style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <span className="tnum" style={{ fontSize: 15, fontWeight: 600 }}>{o.invoiceNumber}</span>
        <span className="ck-ell" style={{ fontSize: 14, color: C.ink2 }}>{o.client?.orgName || '—'}</span>
      </div>
      <div role="cell" style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: 13, minWidth: 0 }}>
        <span className="ck-ell"><span style={{ color: C.muted }}>Shartnoma</span> {o.contractNumber || '—'}</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <span><span style={{ color: C.muted }}>Lot</span> {o.lotNumber || '—'}</span>
          {excel && <a className="ck-link" href={excel} target="_blank" rel="noreferrer" title="Marking Excel" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 500 }}><FileSpreadsheet size={15} aria-hidden="true" />Excel</a>}
        </span>
      </div>
      <div role="cell" style={{ display: 'flex', flexDirection: 'column', gap: 2, fontSize: 13, minWidth: 0 }}>
        <span className="ck-ell"><span style={{ color: C.muted }}>P</span> {o.assignedPicker?.fullName || '—'}</span>
        <span className="ck-ell"><span style={{ color: C.muted }}>M</span> {o.marker?.fullName || '—'}</span>
      </div>
      <div role="cell" className="tnum" style={{ display: 'flex', flexDirection: 'column', fontSize: 13 }}>
        <span style={{ fontWeight: 500 }}>{fTime(o.markingDoneAt)}</span>
        <span style={{ color: C.muted }}>{fDate(o.markingDoneAt)}</span>
      </div>
      <div role="cell" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 4 }}>
        <span className="tnum" style={{ fontSize: 14, fontWeight: 600, color: waitColor }}>{wait}</span>
        <UrgencyChip u={u} />
      </div>
      <div role="cell" style={{ display: 'flex', justifyContent: 'flex-end' }}>
        {!st && <Button onClick={onAccept} style={{ width: '100%', padding: '0 14px' }}>Qabul qilish</Button>}
        {st === 'pending' && (
          <button type="button" className="ck-btn ck-pri is-busy" disabled aria-busy="true" style={{ height: 40, width: '100%', padding: '0 12px', fontSize: 13 }}>
            <Spinner color="#fff" track="rgba(255,255,255,.35)" /> Qabul qilinmoqda
          </button>
        )}
        {st === 'conflict' && <span role="status" style={{ fontSize: 12, lineHeight: 1.35, color: C.danger.text, fontWeight: 500, textAlign: 'right' }}>Boshqa Checker qabul qilgan</span>}
      </div>
    </div>
  );
}

function OrderCard({ o, st, now, onAccept }) {
  const { u, wait, waitColor, excel } = rowInfo(o, now);
  const dd = { margin: 0, overflowWrap: 'anywhere' };
  const dt = { color: C.muted, fontSize: 12 };
  return (
    <article style={{ background: '#fff', border: `1px solid ${C.line}`, borderRadius: 10, padding: 16, display: 'flex', flexDirection: 'column', gap: 14, transition: 'opacity 150ms ease', opacity: st === 'conflict' ? 0.6 : 1 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <span className="tnum" style={{ fontSize: 16, fontWeight: 600 }}>{o.invoiceNumber}</span>
          <span style={{ fontSize: 14, color: C.ink2 }}>{o.client?.orgName || '—'}</span>
        </div>
        <UrgencyChip u={u} />
      </div>
      <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: '10px 16px', fontSize: 13 }}>
        <div><dt style={dt}>Shartnoma</dt><dd style={dd}>{o.contractNumber || '—'}</dd></div>
        <div><dt style={dt}>Lot</dt><dd style={dd}>{o.lotNumber || '—'}</dd></div>
        <div><dt style={dt}>Picker</dt><dd style={dd}>{o.assignedPicker?.fullName || '—'}</dd></div>
        <div><dt style={dt}>Marker</dt><dd style={dd}>{o.marker?.fullName || '—'}</dd></div>
      </dl>
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, paddingTop: 12, borderTop: `1px solid ${C.lineInner}` }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <span style={{ fontSize: 12, color: C.muted }}>Kutmoqda</span>
          <span className="tnum" style={{ fontSize: 15, fontWeight: 600, color: waitColor }}>{wait}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
          <span style={{ fontSize: 12, color: C.muted }}>Marker topshirdi</span>
          <span className="tnum" style={{ fontSize: 13 }}>{fDate(o.markingDoneAt)}, {fTime(o.markingDoneAt)}</span>
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        {excel && (
          <a className="ck-btn ck-sec" href={excel} target="_blank" rel="noreferrer" style={{ height: 44, padding: '0 14px', fontSize: 14, gap: 6 }}>
            <FileSpreadsheet size={15} aria-hidden="true" />Excel
          </a>
        )}
        {!st && <Button h={44} onClick={onAccept} style={{ flex: 1, fontSize: 15 }}>Qabul qilish</Button>}
        {st === 'pending' && (
          <button type="button" className="ck-btn ck-pri is-busy" disabled aria-busy="true" style={{ flex: 1, height: 44, fontSize: 15 }}>
            <Spinner color="#fff" track="rgba(255,255,255,.35)" /> Qabul qilinmoqda…
          </button>
        )}
        {st === 'conflict' && (
          <span role="status" style={{ flex: 1, minHeight: 44, display: 'flex', alignItems: 'center', padding: '0 12px', background: C.danger.bg, borderRadius: 8, fontSize: 13, color: C.danger.text, fontWeight: 500 }}>
            Bu buyurtmani boshqa Checker qabul qilgan
          </span>
        )}
      </div>
    </article>
  );
}

function LoadingTable({ useTable }) {
  if (!useTable) {
    return (
      <div aria-busy="true" aria-label="Yuklanmoqda" className="ck-skel" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(300px,1fr))', gap: 12 }}>
        {[0, 1, 2, 3].map((i) => (
          <div key={i} style={{ background: '#fff', border: `1px solid ${C.line}`, borderRadius: 10, padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Skel w="40%" h={14} bg={C.skel1} /><Skel w="70%" /><Skel w="90%" /><Skel w="60%" /><Skel h={44} r={8} bg={C.skel3} />
          </div>
        ))}
      </div>
    );
  }
  return (
    <div aria-busy="true" aria-label="Yuklanmoqda" className="ck-skel" style={{ background: '#fff', border: `1px solid ${C.line}`, borderRadius: 10, overflow: 'hidden' }}>
      <div style={{ height: 38, background: C.headBg, borderBottom: `1px solid ${C.line}` }} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <div key={i} style={{ display: 'grid', gap: 16, alignItems: 'center', padding: '16px 20px', borderBottom: `1px solid ${C.lineInner}`, gridTemplateColumns: COLS }}>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><Skel w="45%" h={12} bg={C.skel1} /><Skel w="75%" /></span>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><Skel w="80%" /><Skel w="55%" /></span>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><Skel w="70%" /><Skel w="60%" /></span>
          <span style={{ display: 'flex', flexDirection: 'column', gap: 8 }}><Skel w="50%" /><Skel w="70%" /></span>
          <Skel w="60%" />
          <Skel h={40} r={8} bg={C.skel3} />
        </div>
      ))}
    </div>
  );
}
