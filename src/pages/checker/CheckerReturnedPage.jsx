import { useMemo, useState } from 'react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Send, MessageSquareText, RotateCcw, Info, RefreshCw } from 'lucide-react';
import { checkerAPI } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { C } from './ui/tokens';
import {
  Button, Chip, PageHeader, KpiStrip, StateCard, ErrorCard, StaleBanner, Skel, Stepper, Modal, ModalHead, ModalFoot, SubmitError,
  ckToast, isBlocking, isInt, fTime, fDate, fWait, fSum, useNow,
} from './ui/kit';

// ─────────────────────────────────────────────────────────────────────────
// Qaytgan buyurtmalar — Hujjatchi qaytargan buyurtmalar. Checker sababni
// o'qiydi, umumiy quti sonini tuzatadi va hujjatchiga qayta yuboradi.
// Tekshiruv vaqti hisoblanmaydi; stiker qayta yaratilmaydi.
// ─────────────────────────────────────────────────────────────────────────

const ts = (d) => (d ? new Date(d).getTime() : 0);

export default function CheckerReturnedPage() {
  const { contentW, isMobile } = useOutletContext();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { logout } = useAuth();
  const now = useNow(30000);

  const q = useQuery({ queryKey: ['checker-returned'], queryFn: checkerAPI.getReturned, refetchInterval: 15000 });
  const all = useMemo(() => q.data?.data?.data || [], [q.data]);

  const [boxRaw, setBoxRaw] = useState({});
  const [boxErr, setBoxErr] = useState({});
  const [openReason, setOpenReason] = useState({});
  const [hidden, setHidden] = useState({});
  const [modal, setModal] = useState(null); // { id, count }
  const [manual, setManual] = useState(false);

  const visible = all.filter((o) => !hidden[o.id]).sort((a, b) => ts(a.returnedToCheckingAt) - ts(b.returnedToCheckingAt));
  const oldest = visible[0];
  const modalOrder = modal ? all.find((o) => o.id === modal.id) : null;

  const refresh = async () => { setManual(true); try { await q.refetch(); } finally { setManual(false); } };
  const relogin = () => { logout(); navigate('/login'); };
  const invalidateAll = () => ['checker-returned', 'checker-mine', 'checker-available'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));

  const rawOf = (o) => (boxRaw[o.id] != null ? boxRaw[o.id] : String(o.boxCount || 1));
  const setRaw = (o, v) => { setBoxRaw((s) => ({ ...s, [o.id]: v })); setBoxErr((s) => { const n = { ...s }; delete n[o.id]; return n; }); };
  const openResubmit = (o) => {
    const raw = rawOf(o);
    if (!isInt(raw, 1)) {
      setBoxErr((s) => ({ ...s, [o.id]: '1 yoki undan katta butun son kiriting.' }));
      requestAnimationFrame(() => document.getElementById(`ret-${o.id}`)?.focus());
      return;
    }
    setModal({ id: o.id, count: parseInt(raw, 10) });
  };

  const stale = !!q.data && q.isError;
  const hardError = q.isError && !q.data;
  const meta = manual || (q.isFetching && !q.isLoading) ? 'Yangilanmoqda…'
    : q.isLoading ? 'Yuklanmoqda…'
      : hardError ? `So'nggi urinish ${fTime(q.errorUpdatedAt || Date.now(), true)}`
        : `${visible.length} ta qaytgan · Yangilandi ${fTime(q.dataUpdatedAt, true)}`;

  const cols = contentW >= 1000 ? 'minmax(200px,0.9fr) minmax(260px,1.5fr) minmax(250px,1fr)' : contentW >= 640 ? 'minmax(0,1fr) minmax(0,1.3fr)' : 'minmax(0,1fr)';
  const boxSpan = contentW >= 1000 || contentW < 640 ? 'auto' : '1 / -1';
  const btnFlex = contentW < 640 ? '1 1 100%' : '0 0 auto';

  return (
    <>
      <PageHeader
        title="Qaytgan buyurtmalar"
        subtitle="Hujjatchi qaytargan buyurtmalar. Sababni ko'rib chiqing, quti sonini tuzating va qayta yuboring. Tekshiruv vaqti hisoblanmaydi."
        meta={meta} onRefresh={refresh} refreshing={manual}
      />

      {q.isLoading && (
        <div aria-busy="true" aria-label="Yuklanmoqda" className="ck-skel" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {[0, 1].map((i) => (
            <div key={i} style={{ background: '#fff', border: `1px solid ${C.line}`, borderRadius: 10 }}>
              <div style={{ display: 'grid', gap: 20, padding: '18px 20px', gridTemplateColumns: cols }}>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 10 }}><Skel w="50%" h={16} bg={C.skel1} /><Skel w="70%" /><Skel w={120} h={20} r={6} /></span>
                <Skel h={96} r={8} bg={C.skel3} />
                <span style={{ display: 'flex', flexDirection: 'column', gap: 10 }}><Skel w="40%" /><Skel w={160} h={44} r={8} bg={C.skel3} /></span>
              </div>
              <div style={{ height: 68, borderTop: `1px solid ${C.lineInner}`, background: C.footBg, borderRadius: '0 0 10px 10px' }} />
            </div>
          ))}
        </div>
      )}
      {hardError && <ErrorCard error={q.error} endpoint="/checker/orders/returned" onRetry={refresh} onRelogin={relogin} />}

      {!q.isLoading && !hardError && visible.length === 0 && (
        <StateCard icon={RotateCcw} title="Qaytgan buyurtma yo'q" text="Hujjatchi buyurtmani qaytarsa, u sabab bilan birga shu yerda ko'rinadi." action={<Button variant="sec" icon={RefreshCw} loading={manual} loadingLabel="Yangilanmoqda" onClick={refresh}>Yangilash</Button>} />
      )}

      {!q.isLoading && !hardError && visible.length > 0 && (
        <>
          {stale && <StaleBanner at={q.dataUpdatedAt} onRetry={refresh} />}
          <KpiStrip items={[
            { label: 'Tuzatish kutilmoqda', value: visible.length },
            { label: 'Eng oldin qaytarilgan', value: oldest ? `${fWait(now - ts(oldest.returnedToCheckingAt))} oldin` : '—', extra: oldest?.invoiceNumber },
          ]} />

          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {visible.map((o) => {
              const raw = rawOf(o);
              const ok = isInt(raw, 1);
              const n = ok ? parseInt(raw, 10) : null;
              const cur = o.boxCount || null;
              const reason = o.returnReason || '';
              const long = reason.length > 180;
              const isOpen = !!openReason[o.id];
              const diff = !ok ? '' : !cur ? `Yangi qiymat: ${n} ta quti` : n === cur ? "O'zgartirilmagan" : `${cur} → ${n} ta quti (${n > cur ? '+' : '−'}${Math.abs(n - cur)})`;
              return (
                <article key={o.id} aria-labelledby={`ret-h-${o.id}`} data-card-id={o.id} style={{ background: '#fff', border: `1px solid ${C.line}`, borderRadius: 10 }}>
                  <div style={{ display: 'grid', gap: 20, padding: '18px 20px', alignItems: 'start', gridTemplateColumns: cols }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
                      <h2 id={`ret-h-${o.id}`} className="tnum" style={{ margin: 0, fontSize: 19, fontWeight: 600, letterSpacing: '-0.01em', lineHeight: 1.25 }}>{o.invoiceNumber}</h2>
                      <span style={{ fontSize: 14, color: C.ink2 }}>{o.client?.orgName || '—'}</span>
                      <Chip tone="warning" style={{ alignSelf: 'flex-start' }}>Hujjatchi qaytargan</Chip>
                      <dl style={{ margin: '6px 0 0', display: 'grid', gridTemplateColumns: 'auto minmax(0,1fr)', gap: '4px 12px', fontSize: 13 }}>
                        <dt style={{ color: C.muted }}>Summa</dt><dd className="tnum" style={{ margin: 0 }}>{fSum(o.totalAmount)}</dd>
                        {o.assignedPicker?.fullName && (<><dt style={{ color: C.muted }}>Picker</dt><dd style={{ margin: 0 }}>{o.assignedPicker.fullName}</dd></>)}
                        {o.marker?.fullName && (<><dt style={{ color: C.muted }}>Marker</dt><dd style={{ margin: 0 }}>{o.marker.fullName}</dd></>)}
                      </dl>
                    </div>

                    <section aria-label="Hujjatchi sababi" style={{ minWidth: 0, border: `1px solid ${C.warning.border}`, background: C.warning.box, borderRadius: 8, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, color: C.warning.text }}><MessageSquareText size={14} aria-hidden="true" /> Hujjatchi sababi</span>
                      {reason ? (
                        <>
                          <p id={`ret-reason-${o.id}`} className={long && !isOpen ? 'ck-clamp4' : undefined} style={{ margin: 0, fontSize: 14, lineHeight: 1.55, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{reason}</p>
                          {long && (
                            <button type="button" className="ck-btn" aria-expanded={isOpen} aria-controls={`ret-reason-${o.id}`} onClick={() => setOpenReason((s) => ({ ...s, [o.id]: !s[o.id] }))}
                              style={{ alignSelf: 'flex-start', height: 32, padding: '0 8px', marginLeft: -8, border: 'none', background: 'transparent', borderRadius: 6, color: C.primaryHover, fontSize: 13, fontWeight: 600 }}>
                              {isOpen ? 'Qisqartirish' : "To'liq o'qish"}
                            </button>
                          )}
                        </>
                      ) : <p style={{ margin: 0, fontSize: 14, color: C.muted }}>Hujjatchi sabab ko'rsatmagan.</p>}
                    </section>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0, gridColumn: boxSpan }}>
                      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
                        <label htmlFor={`ret-${o.id}`} style={{ fontSize: 14, fontWeight: 600 }}>Quti soni</label>
                        <span className="tnum" style={{ fontSize: 13, color: C.muted }}>Joriy: {cur ? `${cur} ta quti` : 'kiritilmagan'}</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                        <Stepper id={`ret-${o.id}`} raw={raw} min={1} label="Quti soni" invalid={!!boxErr[o.id]} onChange={(v) => setRaw(o, v)} />
                        <span aria-live="polite" className="tnum" style={{ fontSize: 13, fontWeight: 500, color: ok && cur && n !== cur ? C.primaryHover : C.muted }}>{diff}</span>
                      </div>
                      {boxErr[o.id] && <span role="alert" style={{ fontSize: 12, color: C.danger.text }}>{boxErr[o.id]}</span>}
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', padding: '12px 20px', borderTop: `1px solid ${C.lineInner}`, background: C.footBg, borderRadius: '0 0 10px 10px' }}>
                    <span className="tnum" style={{ fontSize: 12, color: C.muted }}>Qaytarildi {fDate(o.returnedToCheckingAt)}, {fTime(o.returnedToCheckingAt)} · {fWait(now - ts(o.returnedToCheckingAt))} oldin</span>
                    <Button h={44} icon={Send} data-card-primary="" onClick={() => openResubmit(o)} style={{ flex: btnFlex }}>Hujjatchiga qayta yuborish</Button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}

      {modal && modalOrder && (
        <ResubmitModal
          order={modalOrder} count={modal.count} mobile={isMobile}
          onClose={() => setModal(null)}
          onDone={() => { setHidden((h) => ({ ...h, [modalOrder.id]: true })); setModal(null); invalidateAll(); }}
          onRefreshList={() => { setModal(null); invalidateAll(); }}
        />
      )}
    </>
  );
}

function ResubmitModal({ order: o, count, mobile, onClose, onDone, onRefreshList }) {
  const [busy, setBusy] = useState(false);
  const [submitErr, setSubmitErr] = useState(null);
  const blocked = submitErr && isBlocking(submitErr);
  const cur = o.boxCount || null;
  const fromTo = cur && cur !== count ? `${cur} → ${count} ta quti` : `${count} ta quti`;
  const changeNote = !cur ? 'avval kiritilmagan' : cur === count ? "o'zgarmadi" : `(${count > cur ? '+' : '−'}${Math.abs(count - cur)})`;

  const submit = async () => {
    if (busy || blocked) return;
    setBusy(true); setSubmitErr(null);
    try {
      await checkerAPI.complete(o.id, { boxCount: count });
      ckToast.ok(`${o.invoiceNumber} hujjatchiga qayta yuborildi (${count} ta quti).`);
      onDone();
    } catch (e) { setBusy(false); setSubmitErr(e); }
  };

  return (
    <Modal onClose={onClose} busy={busy} dirty={false} width={540} labelledBy="xm-title" mobile={mobile} initialFocus="[data-autofocus]">
      <ModalHead id="xm-title" eyebrow="Hujjatchiga qayta yuborish" title={o.invoiceNumber} client={o.client?.orgName} onClose={onClose} busy={busy} />
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <p style={{ margin: 0, fontSize: 14, color: C.ink3 }}>Tuzatilgan buyurtma hujjatchiga qayta yuboriladi va bu ro'yxatdan chiqadi.</p>
        <div style={{ border: `1px solid ${C.line}`, borderRadius: 10, overflow: 'hidden' }}>
          <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: '120px minmax(0,1fr)', gap: '8px 12px', padding: '14px 16px', fontSize: 14 }}>
            <dt style={{ color: C.muted }}>Faktura</dt><dd className="tnum" style={{ margin: 0, fontWeight: 600 }}>{o.invoiceNumber}</dd>
            <dt style={{ color: C.muted }}>Hujjatchi sababi</dt>
            <dd style={{ margin: 0, maxHeight: 120, overflowY: 'auto', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere', color: o.returnReason ? C.ink : C.muted }}>{o.returnReason || "Hujjatchi sabab ko'rsatmagan."}</dd>
          </dl>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '12px 16px', background: C.primary50, borderTop: `1px solid ${C.line}` }}>
            <span style={{ fontSize: 14, color: C.primaryHover, fontWeight: 600 }}>Quti soni</span>
            <span style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
              <span className="tnum" style={{ fontSize: 18, fontWeight: 600 }}>{fromTo}</span>
              <span className="tnum" style={{ fontSize: 13, color: C.ink3 }}>{changeNote}</span>
            </span>
          </div>
        </div>
        {!!cur && cur === count && (
          <div style={{ display: 'flex', gap: 10, padding: '12px 14px', background: C.info.box, border: `1px solid ${C.info.border}`, borderRadius: 8, fontSize: 13, color: C.primaryHover }}>
            <Info size={16} aria-hidden="true" style={{ flex: 'none', marginTop: 1 }} />
            <span>Quti soni o'zgartirilmagan. Sabab quti soniga tegishli bo'lmasa, davom etishingiz mumkin.</span>
          </div>
        )}
        <SubmitError error={submitErr} onRefreshList={onRefreshList} override={{ conflict: ["Buyurtma holati o'zgargan", "Bu buyurtma endi qaytganlar ro'yxatida emas. Ro'yxatni yangilang."] }} />
      </div>
      <ModalFoot mobile={mobile} note="Faqat umumiy quti soni yuboriladi, stiker qayta yaratilmaydi." noteIcon={Info}>
        <Button variant="sec" h={44} onClick={onClose} disabled={busy} style={mobile ? { width: '100%' } : null}>Bekor qilish</Button>
        <Button h={44} icon={Send} loading={busy} loadingLabel="Yuborilmoqda…" disabled={blocked} data-autofocus="" onClick={submit} style={mobile ? { width: '100%' } : null}>Qayta yuborish</Button>
      </ModalFoot>
    </Modal>
  );
}
