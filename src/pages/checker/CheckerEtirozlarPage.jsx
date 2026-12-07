import { useMemo, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Inbox, Send, Reply, SearchX, CircleCheck } from 'lucide-react';
import { checkerAPI } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { C, MONO } from './ui/tokens';
import {
  Button, Chip, SearchField, Segmented, PageHeader, KpiStrip, StateCard, ErrorCard, StaleBanner, Skel, Modal, ModalHead, ModalFoot, SubmitError,
  ckToast, isBlocking, fTime, fDate, fDateTime,
} from './ui/kit';

// ─────────────────────────────────────────────────────────────────────────
// E'tirozlar — "Menga bildirilganlar": Hujjatchi Checkerga bildirgan
// e'tirozlar (javob berish). "Men bildirganlar": Checker Picker/Markerga
// yuborgan e'tirozlar va ularning javoblari (faqat ko'rish) —
// GET /checker/etirozlar/sent. Kartochkalar birinchi yorliq uslubida.
// ─────────────────────────────────────────────────────────────────────────

const ET_LABELS = {
  WRONG_QUANTITY: "Dori miqdori noto'g'ri", WRONG_PRODUCT: "Noto'g'ri dori topshirilgan", WRONG_SERIES: 'Dorining seriyasi boshqa',
  DAMAGED: 'Dori shikastlangan/yaroqsiz', MISSING_PRODUCT: "Mahsulot yo'q edi", OTHER: 'Boshqa sabab',
};
const isPending = (e) => !e.responseComment && e.status !== 'ACCEPTED';
const chipOf = (e) => (isPending(e) ? ['Javob kutilmoqda', 'warning'] : ['Javob berildi', 'success']);
const ts = (d) => (d ? new Date(d).getTime() : 0);

export default function CheckerEtirozlarPage() {
  const { contentW, isMobile } = useOutletContext();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { user, logout } = useAuth();

  const [tab, setTab] = useState('in');
  const qIn = useQuery({ queryKey: ['checker-etirozli'], queryFn: checkerAPI.getEtirozli, refetchInterval: 20000 });
  // "Men bildirganlar" faqat shu yorliq ochilganda yuklanadi
  const qSent = useQuery({ queryKey: ['checker-etirozlar-sent'], queryFn: checkerAPI.getSentEtirozlar, refetchInterval: 30000, enabled: tab === 'out' });
  const q = qIn;
  const cur = tab === 'out' ? qSent : qIn; // sarlavha va "Yangilash" joriy yorliqqa tegishli
  const orders = useMemo(() => qIn.data?.data?.data || [], [qIn.data]);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [view, setView] = useState(null); // { orderId, etirozId }
  const [manual, setManual] = useState(false);

  const all = orders.flatMap((o) => o.etirozlar || []);
  const pending = all.filter(isPending).length;
  const answered = all.length - pending;
  const needle = search.trim().toLowerCase();

  const cards = orders.map((o) => {
    const list = o.etirozlar || [];
    if (needle && !(String(o.invoiceNumber || '').toLowerCase().includes(needle) || (o.client?.orgName || '').toLowerCase().includes(needle))) return null;
    const items = list.filter((e) => filter === 'all' || (filter === 'pending') === isPending(e));
    if (!items.length) return null;
    const pend = list.filter(isPending).length;
    const rows = items.slice().sort((a, b) => (isPending(b) - isPending(a)) || ts(b.createdAt) - ts(a.createdAt));
    return { o, list, rows, pend, latest: Math.max(...list.map((e) => ts(e.createdAt))) };
  }).filter(Boolean).sort((a, b) => ((b.pend > 0) - (a.pend > 0)) || b.latest - a.latest);

  const viewOrder = view ? orders.find((o) => o.id === view.orderId) : null;
  const viewEt = viewOrder ? (viewOrder.etirozlar || []).find((e) => e.id === view.etirozId) : null;

  const refresh = async () => { setManual(true); try { await cur.refetch(); } finally { setManual(false); } };
  const relogin = () => { logout(); navigate('/login'); };

  const stale = !!q.data && q.isError;
  const hardError = q.isError && !q.data;
  const sentList = (qSent.data?.data?.data || []).flatMap((o) => o.etirozlar || []);
  const curSummary = tab === 'out' ? `${sentList.length} ta yuborilgan` : `${pending} ta javob kutilmoqda`;
  const meta = manual || (cur.isFetching && !cur.isLoading) ? 'Yangilanmoqda…'
    : cur.isLoading ? 'Yuklanmoqda…'
      : cur.isError && !cur.data ? `So'nggi urinish ${fTime(cur.errorUpdatedAt || Date.now(), true)}`
        : `${curSummary} · Yangilandi ${fTime(cur.dataUpdatedAt, true)}`;

  const rowCols = contentW >= 640 ? 'minmax(0,1fr) auto' : 'minmax(0,1fr)';
  const btnW = contentW >= 640 ? 'auto' : '100%';
  const noPendingOnly = !needle && filter === 'pending';

  const onTabKey = (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const nextTab = tab === 'in' ? 'out' : 'in';
    setTab(nextTab);
    requestAnimationFrame(() => document.getElementById(`et-tab-${nextTab}`)?.focus());
  };

  const TABS = [['in', 'Menga bildirilganlar', Inbox, pending], ['out', 'Men bildirganlar', Send, 0]];

  return (
    <>
      <PageHeader
        title="E'tirozlar"
        subtitle={tab === 'out' ? "Siz Picker va Markerga bildirgan e'tirozlar va ularga berilgan javoblar." : "Hujjatchi sizga bildirgan e'tirozlarni ko'rib chiqing va javob bering."}
        meta={meta} onRefresh={refresh} refreshing={manual} />

      <div role="tablist" aria-label="E'tirozlar yo'nalishi" style={{ display: 'flex', gap: 4, borderBottom: `1px solid ${C.line}`, overflowX: 'auto', overflowY: 'hidden' }}>
        {TABS.map(([k, label, Icon, count]) => {
          const on = tab === k;
          return (
            <button
              key={k} type="button" role="tab" id={`et-tab-${k}`} aria-selected={on} aria-controls={`et-panel-${k}`} tabIndex={on ? 0 : -1}
              onClick={() => setTab(k)} onKeyDown={onTabKey}
              style={{ height: 44, padding: '0 14px', border: 'none', background: 'transparent', display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: `inset 0 -2px 0 ${on ? C.primary : 'transparent'}`, color: on ? C.ink : C.ink3, fontWeight: on ? 600 : 500 }}
            >
              <Icon size={16} aria-hidden="true" style={{ color: on ? C.primary : C.muted }} />{label}
              {count > 0 && (
                <span className="tnum" style={{ minWidth: 22, height: 20, padding: '0 7px', borderRadius: 10, fontSize: 12, fontWeight: 600, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: C.danger.bg, color: C.danger.text }}>
                  {count}<span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}> ta javob kutilmoqda</span>
                </span>
              )}
            </button>
          );
        })}
      </div>

      {tab === 'out' && <SentPanel q={qSent} contentW={contentW} onRefresh={refresh} onRelogin={relogin} />}

      {tab === 'in' && (
        <div role="tabpanel" id="et-panel-in" aria-labelledby="et-tab-in" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {q.isLoading && (
            <div aria-busy="true" aria-label="Yuklanmoqda" className="ck-skel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {[0, 1, 2].map((i) => (
                <div key={i} style={{ background: '#fff', border: `1px solid ${C.line}`, borderRadius: 10, overflow: 'hidden' }}>
                  <div style={{ padding: '16px 20px', borderBottom: `1px solid ${C.lineInner}`, display: 'flex', flexDirection: 'column', gap: 8 }}><Skel w={140} h={16} /><Skel w={200} h={12} bg={C.skel3} /></div>
                  <div style={{ padding: '16px 20px', display: 'flex', justifyContent: 'space-between', gap: 20 }}>
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}><Skel w="45%" h={12} /><Skel w="75%" h={12} bg={C.skel3} /></div>
                    <Skel w={120} h={40} r={8} />
                  </div>
                </div>
              ))}
            </div>
          )}
          {hardError && <ErrorCard error={q.error} endpoint="/checker/etirozlar" onRetry={refresh} onRelogin={relogin} />}
          {!q.isLoading && !hardError && all.length === 0 && (
            <StateCard icon={Inbox} title="Sizga bildirilgan e'tiroz yo'q" text="Hujjatchi e'tiroz bildirsa, u shu yerda javobingizni kutadi." />
          )}

          {!q.isLoading && !hardError && all.length > 0 && (
            <>
              {stale && <StaleBanner at={q.dataUpdatedAt} onRetry={refresh} />}
              <KpiStrip min={180} items={[
                { label: 'Javob kutilmoqda', value: pending, color: pending ? C.warning.text : C.ink },
                { label: 'Javob berilgan', value: answered },
                { label: 'Buyurtmalar', value: orders.length },
              ]} />
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                <SearchField value={search} onChange={setSearch} />
                <Segmented label="Holat bo'yicha filtr" value={filter} onChange={setFilter} options={[
                  { value: 'all', label: 'Barchasi', count: all.length },
                  { value: 'pending', label: 'Javob kutilmoqda', count: pending },
                  { value: 'answered', label: 'Javob berilgan', count: answered },
                ]} />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {cards.map(({ o, list, rows, pend }) => (
                  <article key={o.id} aria-labelledby={`et-h-${o.id}`} style={{ background: '#fff', borderRadius: 10, border: `1px solid ${pend ? C.warning.border : C.line}` }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', padding: '14px 20px', borderBottom: `1px solid ${C.lineInner}` }}>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                        <h2 id={`et-h-${o.id}`} className="tnum" style={{ margin: 0, fontSize: 18, fontWeight: 600, letterSpacing: '-0.01em', lineHeight: 1.3 }}>{o.invoiceNumber}</h2>
                        <span style={{ fontSize: 14, color: C.ink2 }}>{o.client?.orgName || '—'}</span>
                      </div>
                      <span className="tnum" style={{ fontSize: 13, color: C.ink3, paddingTop: 4 }}>
                        {list.length} ta e'tiroz{pend ? ` · ${pend} ta javob kutilmoqda` : ' · barchasiga javob berilgan'}
                      </span>
                    </div>
                    <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                      {rows.map((e, i) => {
                        const ch = chipOf(e);
                        const p = isPending(e);
                        return (
                          <li key={e.id} data-card-id={e.id} style={{ display: 'grid', gap: '12px 20px', padding: '14px 20px', alignItems: 'start', borderTop: i ? `1px solid ${C.lineInner}` : 'none', gridTemplateColumns: rowCols }}>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                                <span style={{ fontSize: 14, fontWeight: 600 }}>{ET_LABELS[e.type] || e.type}</span>
                                <Chip tone={ch[1]}>{ch[0]}</Chip>
                              </div>
                              {e.comment && <p className="ck-clamp3" style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: C.ink2, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>«{e.comment}»</p>}
                              <span className="tnum" style={{ fontSize: 12, color: C.muted }}>Hujjatchi · {fDate(e.createdAt)}, {fTime(e.createdAt)}</span>
                              {e.responseComment && (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 2, marginTop: 4, padding: '10px 12px', background: C.headBg, border: `1px solid ${C.line}`, borderRadius: 8, minWidth: 0 }}>
                                  <span style={{ fontSize: 12, fontWeight: 600, color: C.ink3 }}>Javobingiz</span>
                                  <span className="ck-clamp3" style={{ fontSize: 14, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{e.responseComment}</span>
                                </div>
                              )}
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                              {p
                                ? <Button icon={Reply} data-card-primary="" onClick={() => setView({ orderId: o.id, etirozId: e.id })} style={{ width: btnW }}>Javob berish</Button>
                                : <Button variant="sec" data-card-primary="" onClick={() => setView({ orderId: o.id, etirozId: e.id })} style={{ width: btnW }}>Batafsil</Button>}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </article>
                ))}
              </div>

              {cards.length === 0 && (
                <StateCard
                  icon={noPendingOnly ? CircleCheck : SearchX} pad="48px 24px"
                  title={noPendingOnly ? "Javob kutayotgan e'tiroz yo'q" : "Mos e'tiroz topilmadi"}
                  text={noPendingOnly ? "Barcha e'tirozlarga javob berilgan." : "Qidiruv yoki filtr shartlarini o'zgartiring."}
                  action={<Button variant="sec" onClick={() => { setSearch(''); setFilter('all'); }}>Barchasini ko'rsatish</Button>}
                />
              )}
            </>
          )}
        </div>
      )}

      {view && viewOrder && viewEt && (
        <ReplyModal
          order={viewOrder} et={viewEt} userName={user?.fullName} mobile={isMobile}
          onClose={() => setView(null)}
          onDone={() => { setView(null); qc.invalidateQueries({ queryKey: ['checker-etirozli'] }); }}
          onRefreshList={() => { setView(null); qc.invalidateQueries({ queryKey: ['checker-etirozli'] }); }}
        />
      )}
    </>
  );
}

// ── Men bildirganlar ─────────────────────────────────────────────────────
// Picker/Marker javobi: ACCEPTED = xatoni tan oldi, REJECTED = rozi emas
// (sabablari bilan). Jarima e'tiroz yuborilganda yozilgan, javob uni bekor qilmaydi.
const REJECT_LABELS = {
  WRONG_QUANTITY: "Dori miqdori to'g'ri edi", WRONG_PRODUCT: "To'g'ri dori olib keldim", WRONG_SERIES: "Seriya to'g'ri edi",
  DAMAGED: 'Dori shikastlanmagan edi', MISSING_PRODUCT: 'Barcha mahsulotlar bor edi', OTHER: 'Boshqa izoh',
};
const sentChip = (e) => (e.status === 'ACCEPTED' ? ['Qabul qilindi', 'success'] : e.status === 'REJECTED' ? ['Rad etildi', 'danger'] : ['Javob kutilmoqda', 'warning']);
const sentPending = (e) => e.status === 'PENDING';

function SentPanel({ q, contentW, onRefresh, onRelogin }) {
  const orders = q.data?.data?.data || [];
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const all = orders.flatMap((o) => o.etirozlar || []);
  const pending = all.filter(sentPending).length;
  const accepted = all.filter((e) => e.status === 'ACCEPTED').length;
  const rejected = all.filter((e) => e.status === 'REJECTED').length;
  const needle = search.trim().toLowerCase();
  const stale = !!q.data && q.isError;
  const hardError = q.isError && !q.data;
  const rowCols = contentW >= 640 ? 'minmax(0,1fr) auto' : 'minmax(0,1fr)';

  const cards = orders.map((o) => {
    if (needle && !(String(o.invoiceNumber || '').toLowerCase().includes(needle) || (o.client?.orgName || '').toLowerCase().includes(needle))) return null;
    const rows = (o.etirozlar || []).filter((e) => filter === 'all' || (filter === 'pending' ? sentPending(e) : !sentPending(e)));
    return rows.length ? { o, rows, list: o.etirozlar || [] } : null;
  }).filter(Boolean);

  return (
    <div role="tabpanel" id="et-panel-out" aria-labelledby="et-tab-out" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {q.isLoading && (
        <div aria-busy="true" aria-label="Yuklanmoqda" className="ck-skel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {[0, 1].map((i) => (
            <div key={i} style={{ background: '#fff', border: `1px solid ${C.line}`, borderRadius: 10, padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Skel w={140} h={16} /><Skel w="60%" h={12} bg={C.skel3} />
            </div>
          ))}
        </div>
      )}
      {hardError && <ErrorCard error={q.error} endpoint="/checker/etirozlar/sent" onRetry={onRefresh} onRelogin={onRelogin} />}
      {!q.isLoading && !hardError && all.length === 0 && (
        <StateCard
          icon={Send} pad="56px 24px"
          title="Siz hali e'tiroz bildirmagansiz"
          text="E'tiroz «Mening buyurtmalarim» sahifasida bildiriladi. Yuborilgan e'tirozlar va Picker/Marker javoblari shu yerda ko'rinadi."
          action={<Link to="/checker/mine" className="ck-btn ck-sec" style={{ height: 40, padding: '0 16px', fontSize: 14 }}>Mening buyurtmalarimga o'tish</Link>}
        />
      )}
      {!q.isLoading && !hardError && all.length > 0 && (
        <>
          {stale && <StaleBanner at={q.dataUpdatedAt} onRetry={onRefresh} />}
          <KpiStrip min={160} items={[
            { label: 'Javob kutilmoqda', value: pending, color: pending ? C.warning.text : C.ink },
            { label: 'Qabul qilindi', value: accepted },
            { label: 'Rad etildi', value: rejected, color: rejected ? C.danger.text : C.ink },
            { label: 'Buyurtmalar', value: orders.length },
          ]} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <SearchField value={search} onChange={setSearch} />
            <Segmented label="Holat bo'yicha filtr" value={filter} onChange={setFilter} options={[
              { value: 'all', label: 'Barchasi', count: all.length },
              { value: 'pending', label: 'Javob kutilmoqda', count: pending },
              { value: 'answered', label: 'Javob berilgan', count: accepted + rejected },
            ]} />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {cards.map(({ o, rows, list }) => {
              const pend = list.filter(sentPending).length;
              return (
                <article key={o.id} aria-labelledby={`es-h-${o.id}`} style={{ background: '#fff', borderRadius: 10, border: `1px solid ${C.line}` }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', padding: '14px 20px', borderBottom: `1px solid ${C.lineInner}` }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                      <h2 id={`es-h-${o.id}`} className="tnum" style={{ margin: 0, fontSize: 18, fontWeight: 600, letterSpacing: '-0.01em', lineHeight: 1.3 }}>{o.invoiceNumber}</h2>
                      <span style={{ fontSize: 14, color: C.ink2 }}>{o.client?.orgName || '—'}</span>
                    </div>
                    <span className="tnum" style={{ fontSize: 13, color: C.ink3, paddingTop: 4 }}>
                      {list.length} ta e'tiroz{pend ? ` · ${pend} ta javob kutilmoqda` : ' · barchasiga javob berilgan'}
                    </span>
                  </div>
                  <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                    {rows.map((e, i) => {
                      const ch = sentChip(e);
                      const isPicker = e.toRole === 'PICKER';
                      const who = (isPicker ? o.assignedPicker?.fullName : o.marker?.fullName) || '—';
                      return (
                        <li key={e.id} data-card-id={e.id} style={{ display: 'grid', gap: '12px 20px', padding: '14px 20px', alignItems: 'start', borderTop: i ? `1px solid ${C.lineInner}` : 'none', gridTemplateColumns: rowCols }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                              <span style={{ fontSize: 14, fontWeight: 600 }}>{ET_LABELS[e.type] || e.type}</span>
                              <Chip tone={ch[1]}>{ch[0]}</Chip>
                            </div>
                            {e.comment && <p className="ck-clamp3" style={{ margin: 0, fontSize: 14, lineHeight: 1.55, color: C.ink2, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>«{e.comment}»</p>}
                            <span className="tnum" style={{ fontSize: 12, color: C.muted }}>
                              {isPicker ? 'Picker' : 'Marker'}ga · {who} · {fDate(e.createdAt)}, {fTime(e.createdAt)}
                            </span>
                            {e.status === 'REJECTED' && (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4, padding: '10px 12px', background: C.headBg, border: `1px solid ${C.line}`, borderRadius: 8, minWidth: 0 }}>
                                <span style={{ fontSize: 12, fontWeight: 600, color: C.ink3 }}>{isPicker ? 'Picker' : 'Marker'} javobi{e.resolvedAt ? ` · ${fDate(e.resolvedAt)}, ${fTime(e.resolvedAt)}` : ''}</span>
                                {e.responseTypes?.length > 0 && (
                                  <span style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{e.responseTypes.map((t) => <Chip key={t} tone="neutral">{REJECT_LABELS[t] || t}</Chip>)}</span>
                                )}
                                {e.responseComment && <span className="ck-clamp3" style={{ fontSize: 14, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{e.responseComment}</span>}
                              </div>
                            )}
                            {e.status === 'ACCEPTED' && (
                              <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: C.ink3 }}>
                                <CircleCheck size={14} aria-hidden="true" style={{ color: C.success.text }} />
                                {isPicker ? 'Picker' : 'Marker'} xatoni tan oldi{e.resolvedAt ? ` · ${fDate(e.resolvedAt)}, ${fTime(e.resolvedAt)}` : ''}
                              </span>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </article>
              );
            })}
          </div>

          {cards.length === 0 && (
            <StateCard
              icon={SearchX} pad="48px 24px"
              title="Mos e'tiroz topilmadi" text="Qidiruv yoki filtr shartlarini o'zgartiring."
              action={<Button variant="sec" onClick={() => { setSearch(''); setFilter('all'); }}>Barchasini ko'rsatish</Button>}
            />
          )}
          <p style={{ margin: 0, fontSize: 13, color: C.muted }}>Jarima e'tiroz yuborilganda yozilgan — Picker/Marker javobi uni bekor qilmaydi.</p>
        </>
      )}
    </div>
  );
}

function ReplyModal({ order: o, et, userName, mobile, onClose, onDone, onRefreshList }) {
  const pend = isPending(et);
  const ch = chipOf(et);
  const [reply, setReply] = useState('');
  const [replyErr, setReplyErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [submitErr, setSubmitErr] = useState(null);
  const blocked = submitErr && isBlocking(submitErr);

  const submit = async () => {
    if (busy || blocked) return;
    if (!reply.trim()) { setReplyErr('Javob matnini kiriting.'); document.getElementById('ev-reply')?.focus(); return; }
    setBusy(true); setSubmitErr(null);
    try {
      await checkerAPI.respondEtirov(et.id, { responseComment: reply.trim() });
      ckToast.ok(`${o.invoiceNumber} bo'yicha javob saqlandi.`);
      onDone();
    } catch (e) { setBusy(false); setSubmitErr(e); }
  };

  const dt = { color: C.muted };
  return (
    <Modal onClose={onClose} busy={busy} dirty={!!reply.trim()} width={580} labelledBy="vm-title" mobile={mobile} initialFocus={pend ? '#ev-reply' : '[aria-label="Yopish"]'}>
      <ModalHead id="vm-title" eyebrow="Menga bildirilgan e'tiroz" title={o.invoiceNumber} client={o.client?.orgName} chip={<Chip tone={ch[1]}>{ch[0]}</Chip>} onClose={onClose} busy={busy} />
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: '120px minmax(0,1fr)', gap: '10px 12px', fontSize: 14 }}>
          <dt style={dt}>Sabab</dt><dd style={{ margin: 0, fontWeight: 600 }}>{ET_LABELS[et.type] || et.type}</dd>
          <dt style={dt}>Izoh</dt><dd style={{ margin: 0, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', color: et.comment ? C.ink : C.muted }}>{et.comment || 'Izoh yozilmagan.'}</dd>
          <dt style={dt}>Kimdan</dt><dd style={{ margin: 0 }}>Hujjatchi</dd>
          <dt style={dt}>Kimga</dt><dd style={{ margin: 0 }}>Siz · {userName || 'Checker'}</dd>
          <dt style={dt}>Yuborilgan</dt><dd className="tnum" style={{ margin: 0 }}>{fDateTime(et.createdAt)}</dd>
          <dt style={dt}>E'tiroz ID</dt><dd style={{ margin: 0, fontFamily: MONO, fontSize: 13, color: C.ink3, overflowWrap: 'anywhere' }}>{et.id}</dd>
        </dl>
        {!pend && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '12px 14px', background: C.headBg, border: `1px solid ${C.line}`, borderRadius: 8 }}>
            <span style={{ fontSize: 13, fontWeight: 600, color: C.ink3 }}>Javobingiz</span>
            <span style={{ fontSize: 14, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{et.responseComment || '—'}</span>
          </div>
        )}
        {pend && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 18, borderTop: `1px solid ${C.lineInner}` }}>
            <label htmlFor="ev-reply" style={{ fontSize: 14, fontWeight: 600 }}>Javobingiz <span aria-hidden="true" style={{ color: C.danger.text }}>*</span></label>
            <textarea
              id="ev-reply" rows={4} className={`ck-in ${replyErr ? 'invalid' : ''}`} aria-required="true" aria-invalid={!!replyErr || undefined}
              aria-describedby="ev-reply-hint ev-reply-err" value={reply} disabled={busy}
              onChange={(e) => { setReply(e.target.value); setReplyErr(''); }}
              placeholder="Masalan: qutini qayta tekshirdim, yetishmagan mahsulot qo'shildi"
            />
            {replyErr && <span id="ev-reply-err" style={{ fontSize: 12, color: C.danger.text }}>{replyErr}</span>}
            <span id="ev-reply-hint" style={{ fontSize: 12, color: C.muted }}>Saqlangan javobni bu sahifadan o'zgartirib bo'lmaydi.</span>
          </div>
        )}
        <SubmitError error={submitErr} onRefreshList={onRefreshList} override={{ conflict: ["Bu e'tirozga allaqachon javob berilgan", "Javob boshqa oyna yoki qurilmadan saqlangan bo'lishi mumkin. Ro'yxatni yangilang."] }} />
      </div>
      <ModalFoot mobile={mobile}>
        <Button variant="sec" h={44} onClick={onClose} disabled={busy} style={mobile ? { width: '100%' } : null}>Yopish</Button>
        {pend && <Button h={44} icon={Send} loading={busy} loadingLabel="Saqlanmoqda…" disabled={blocked} onClick={submit} style={mobile ? { width: '100%' } : null}>Javob yuborish</Button>}
      </ModalFoot>
    </Modal>
  );
}
