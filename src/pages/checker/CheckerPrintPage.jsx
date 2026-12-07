import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Printer, Pencil, Package, Save, RotateCcw, X, Lock, Info, SearchX } from 'lucide-react';
import { orderAPI, checkerAPI } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { C } from './ui/tokens';
import {
  Button, Chip, Segmented, StateCard, ErrorCard, SubmitError, Stepper, Skel,
  ckToast, isInt, fDate, fTime,
} from './ui/kit';

// ─────────────────────────────────────────────────────────────────────────
// Stiker chop etish — 6×6 sm quti stikerlari. Ekrandagi qism Checker paneli
// uslubida; stikerning o'zi (chop etiladigan qism) avvalgidek qoladi.
// Hujjatchi hujjat chiqargan bo'lsa (dispatchDocumentId) qutilarni
// o'zgartirish yopiladi — hujjatdagi son bilan farq qilmasligi uchun.
// ─────────────────────────────────────────────────────────────────────────

const BOX_TYPES = [['SBOR', 'Sbor'], ['ORIGINAL', 'Original'], ['XALTA', 'Xalta']];
const BOX_TYPE_LABELS = { SBOR: 'Sbor', ORIGINAL: 'Original', XALTA: 'Xalta' };
const BOX_TYPE_COLORS = {
  SBOR: { bg: '#EFF6FF', border: '#BFDBFE', text: '#1D4ED8' },
  ORIGINAL: { bg: '#F0FDF4', border: '#BBF7D0', text: '#15803D' },
  XALTA: { bg: '#FFFBEB', border: '#FDE68A', text: '#B45309' },
};

function buildLabels(boxBreakdown) {
  const flat = [];
  (boxBreakdown || []).forEach(({ type, count }) => { for (let i = 0; i < count; i += 1) flat.push({ type }); });
  return flat.map((l, idx) => ({ ...l, index: idx + 1, total: flat.length }));
}

// Chop etiladigan stiker (o'lchami va tarkibi o'zgarmagan)
function Label({ order, box }) {
  const color = BOX_TYPE_COLORS[box.type] || BOX_TYPE_COLORS.SBOR;
  const orgName = order.labelOrgName || order.client?.orgName;
  const address = order.labelAddress || order.client?.address;
  const cap = { fontSize: 10, color: '#9CA3AF', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.025em', margin: 0 };
  const ell = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' };
  return (
    <div className="label-card" style={{ width: '6cm', height: '6cm', boxSizing: 'border-box', border: '1px solid #E5E7EB', borderRadius: 10, overflow: 'hidden', background: '#fff', display: 'flex', flexDirection: 'column', color: '#111827' }}>
      <div style={{ padding: '0.26cm 0.3cm', borderBottom: '1px solid #E5E7EB', overflow: 'hidden' }}>
        <p style={{ ...ell, margin: 0, fontSize: 18, fontWeight: 900, lineHeight: 1.25 }}>{orgName}</p>
        <p style={{ ...ell, margin: '2px 0 0', fontSize: 14, color: '#6B7280', lineHeight: 1.25 }}>{address || '—'}</p>
      </div>
      <div style={{ padding: '0.22cm 0.3cm', borderBottom: '1px solid #E5E7EB', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ minWidth: 0 }}><p style={cap}>Faktura</p><p style={{ ...ell, margin: 0, fontSize: 16, fontWeight: 900, lineHeight: 1.25 }}>{order.invoiceNumber}</p></div>
        <div style={{ minWidth: 0, textAlign: 'right' }}><p style={cap}>Shartnoma</p><p style={{ ...ell, margin: 0, fontSize: 16, fontWeight: 900, lineHeight: 1.25 }}>{order.contractNumber || '—'}</p></div>
      </div>
      <div style={{ padding: '0.22cm 0.3cm', borderBottom: '1px solid #E5E7EB', flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ background: color.bg, color: color.text, border: `1.5px solid ${color.border}`, fontSize: 15, fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.05em', padding: '6px 12px', borderRadius: 8 }}>
          {BOX_TYPE_LABELS[box.type] || box.type}
        </span>
        <div style={{ textAlign: 'right' }}><p style={cap}>Soni</p><span style={{ fontSize: 30, fontWeight: 900, lineHeight: 1 }}>{box.index}/{box.total}</span></div>
      </div>
      <div style={{ padding: '0.2cm 0.3cm', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div><p style={{ ...cap, fontSize: 9 }}>Sana</p><p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: '#374151' }}>{fDate(order.checkingDoneAt || Date.now())}</p></div>
        <div style={{ textAlign: 'right' }}><p style={{ ...cap, fontSize: 9 }}>Vaqt</p><p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: '#374151' }}>{fTime(order.checkingDoneAt || Date.now())}</p></div>
      </div>
    </div>
  );
}

function Panel({ title, hint, icon: Icon, onClose, children }) {
  return (
    <section className="ck-noprint" style={{ background: '#fff', border: `1px solid ${C.line}`, borderRadius: 10 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '14px 20px', borderBottom: `1px solid ${C.lineInner}` }}>
        <Icon size={18} aria-hidden="true" style={{ color: C.ink3, marginTop: 2, flex: 'none' }} />
        <div style={{ flex: 1, minWidth: 0 }}>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>{title}</h2>
          {hint && <p style={{ margin: '2px 0 0', fontSize: 13, color: C.muted }}>{hint}</p>}
        </div>
        <button type="button" className="ck-ib" aria-label="Yopish" title="Yopish" onClick={onClose}><X size={18} /></button>
      </div>
      <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>{children}</div>
    </section>
  );
}

// Stiker matni (tashkilot/manzil) — faqat shu buyurtma stikeri uchun
function EditLabelPanel({ order, onClose }) {
  const qc = useQueryClient();
  const [orgName, setOrgName] = useState(order.labelOrgName || order.client?.orgName || '');
  const [address, setAddress] = useState(order.labelAddress || order.client?.address || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [nameErr, setNameErr] = useState('');
  const isOverridden = !!(order.labelOrgName || order.labelAddress);

  const save = async (data, msg) => {
    setBusy(true); setErr(null);
    try {
      await checkerAPI.updateLabel(order.id, data);
      ckToast.ok(msg);
      await qc.invalidateQueries({ queryKey: ['order', order.id] });
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  const onSave = () => {
    if (!orgName.trim()) { setNameErr('Tashkilot nomini kiriting.'); document.getElementById('lb-org')?.focus(); return; }
    save({ labelOrgName: orgName.trim(), labelAddress: address.trim() }, "Stiker ma'lumotlari yangilandi.");
  };
  const reset = () => {
    setOrgName(order.client?.orgName || ''); setAddress(order.client?.address || '');
    save({ labelOrgName: '', labelAddress: '' }, 'Stiker matni asl holiga qaytarildi.');
  };
  const field = { display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 };

  return (
    <Panel title="Stiker matnini tahrirlash" hint="Faqat shu stikerda ko'rinadi — mijoz yozuvi o'zgarmaydi." icon={Pencil} onClose={onClose}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 14 }}>
        <div style={field}>
          <label htmlFor="lb-org" style={{ fontSize: 14, fontWeight: 600 }}>Tashkilot nomi</label>
          <input id="lb-org" className={`ck-in ${nameErr ? 'invalid' : ''}`} value={orgName} disabled={busy} placeholder={order.client?.orgName} onChange={(e) => { setOrgName(e.target.value); setNameErr(''); }} />
          {nameErr && <span style={{ fontSize: 12, color: C.danger.text }}>{nameErr}</span>}
        </div>
        <div style={field}>
          <label htmlFor="lb-addr" style={{ fontSize: 14, fontWeight: 600 }}>Manzil</label>
          <input id="lb-addr" className="ck-in" value={address} disabled={busy} placeholder={order.client?.address || '—'} onChange={(e) => setAddress(e.target.value)} />
        </div>
      </div>
      {isOverridden && (
        <div style={{ display: 'flex', gap: 10, padding: '12px 14px', background: C.info.box, border: `1px solid ${C.info.border}`, borderRadius: 8, fontSize: 13, color: C.primaryHover }}>
          <Info size={16} aria-hidden="true" style={{ flex: 'none', marginTop: 1 }} />
          <span>Bu stikerda mijozning asl nomi/manzili o'rniga tahrirlangan matn ko'rsatilmoqda.</span>
        </div>
      )}
      <SubmitError error={err} />
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
        {isOverridden && <Button variant="ghost" icon={RotateCcw} disabled={busy} onClick={reset}>Aslicha qaytarish</Button>}
        <Button icon={Save} loading={busy} loadingLabel="Saqlanmoqda…" onClick={onSave}>Saqlash</Button>
      </div>
    </Panel>
  );
}

// Qutilar soni/tarkibi — chop etishdan keyin ham tuzatish mumkin (hujjat chiqmaguncha)
function EditBoxesPanel({ order, onClose }) {
  const qc = useQueryClient();
  const hasBreakdown = Array.isArray(order.boxBreakdown) && order.boxBreakdown.length > 0;
  const [mode, setMode] = useState(hasBreakdown ? 'types' : 'simple');
  const [raw, setRaw] = useState(() => Object.fromEntries(BOX_TYPES.map(([k]) => [k, String((order.boxBreakdown || []).find((b) => b.type === k)?.count || 0)])));
  const [simple, setSimple] = useState(String(order.boxCount || 1));
  const [fieldErr, setFieldErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const allValid = BOX_TYPES.every(([k]) => isInt(raw[k], 0));
  const total = allValid ? BOX_TYPES.reduce((s, [k]) => s + parseInt(raw[k], 10), 0) : null;

  const save = async () => {
    if (mode === 'types') {
      if (!allValid) { setFieldErr('0 yoki undan katta butun son kiriting.'); return; }
      if (!total) { setFieldErr('Kamida bitta tur uchun quti sonini kiriting (Sbor, Original yoki Xalta).'); return; }
    } else if (!isInt(simple, 1)) { setFieldErr('1 yoki undan katta butun son kiriting.'); return; }
    setFieldErr(''); setBusy(true); setErr(null);
    try {
      if (mode === 'types') {
        await checkerAPI.updateBoxes(order.id, { boxes: BOX_TYPES.map(([k]) => ({ type: k, count: parseInt(raw[k], 10) })).filter((b) => b.count > 0) });
      } else {
        await checkerAPI.updateBoxes(order.id, { boxCount: parseInt(simple, 10) });
      }
      ckToast.ok(`Qutilar soni yangilandi (${mode === 'types' ? total : parseInt(simple, 10)} ta quti).`);
      await qc.invalidateQueries({ queryKey: ['order', order.id] });
      qc.invalidateQueries({ queryKey: ['checker-history'] });
      onClose();
    } catch (e) { setErr(e); setBusy(false); }
  };

  return (
    <Panel title="Qutilar sonini tahrirlash" hint="Stikerlar yangi taqsimot bo'yicha qayta hosil bo'ladi." icon={Package} onClose={onClose}>
      <Segmented label="Kiritish usuli" value={mode} onChange={(v) => { setMode(v); setFieldErr(''); }} options={[{ value: 'types', label: "Tur bo'yicha" }, { value: 'simple', label: 'Umumiy son' }]} />
      {mode === 'types' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 420 }}>
          {BOX_TYPES.map(([k, label]) => (
            <div key={k} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '6px 6px 6px 14px', border: `1px solid ${C.line}`, borderRadius: 8 }}>
              <span style={{ fontSize: 14, fontWeight: 500 }}>{label}</span>
              <Stepper raw={raw[k]} min={0} label={label} disabled={busy} invalid={!!fieldErr && !isInt(raw[k], 0)} onChange={(v) => { setRaw((r) => ({ ...r, [k]: v })); setFieldErr(''); }} />
            </div>
          ))}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', background: C.primary50, borderRadius: 8 }}>
            <span style={{ fontSize: 14, color: C.primaryHover, fontWeight: 500 }}>Jami</span>
            <span className="tnum" aria-live="polite" style={{ fontSize: 18, fontWeight: 600 }}>{total == null ? '—' : `${total} ta quti`}</span>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Stepper raw={simple} min={1} label="Quti soni" disabled={busy} invalid={!!fieldErr} onChange={(v) => { setSimple(v); setFieldErr(''); }} />
            <span style={{ fontSize: 14, color: C.muted }}>ta quti · stiker yaratilmaydi</span>
          </div>
        </div>
      )}
      {fieldErr && <span role="alert" style={{ fontSize: 13, color: C.danger.text, fontWeight: 500 }}>{fieldErr}</span>}
      <SubmitError error={err} override={{ conflict: ["O'zgartirib bo'lmaydi", "Bu buyurtma qutilarini o'zgartirishga ruxsat yo'q yoki holati o'zgargan."] }} />
      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
        <Button variant="sec" disabled={busy} onClick={onClose}>Bekor qilish</Button>
        <Button icon={Save} loading={busy} loadingLabel="Saqlanmoqda…" onClick={save}>Saqlash</Button>
      </div>
    </Panel>
  );
}

export default function CheckerPrintPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [panel, setPanel] = useState(null); // 'label' | 'boxes'

  const q = useQuery({ queryKey: ['order', id], queryFn: () => orderAPI.getOne(id), select: (r) => r.data.data });
  const order = q.data;
  const back = () => (window.history.length > 1 ? navigate(-1) : navigate('/checker/history'));

  if (q.isLoading) {
    return (
      <div aria-busy="true" aria-label="Yuklanmoqda" className="ck-skel" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <Skel w={260} h={24} bg={C.skel1} />
        <Skel h={76} r={10} bg="#fff" />
        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>{[0, 1, 2].map((i) => <Skel key={i} w={227} h={227} r={10} bg="#fff" />)}</div>
      </div>
    );
  }
  if (!order) {
    if (q.error?.response?.status === 404 || !q.error) {
      return <StateCard icon={SearchX} title="Buyurtma topilmadi" text="Buyurtma o'chirilgan yoki sizga tegishli emas." action={<Button variant="sec" icon={ArrowLeft} onClick={() => navigate('/checker/history')}>Tarixga qaytish</Button>} />;
    }
    return <ErrorCard error={q.error} endpoint={`/orders/${id}`} onRetry={() => q.refetch()} onRelogin={() => { logout(); navigate('/login'); }} />;
  }

  const labels = buildLabels(order.boxBreakdown);
  const locked = !!order.dispatchDocumentId;
  const dl = { margin: 0, display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 };

  return (
    <>
      <style>{`
        @media print {
          @page { size: 6cm 6cm; margin: 0; }
          body * { visibility: hidden; }
          #print-area, #print-area * { visibility: visible; }
          #print-area { position: absolute; top: 0; left: 0; gap: 0 !important; padding: 0 !important; background: none !important; border: none !important; }
          .label-card { page-break-after: always; border-radius: 0 !important; }
          .label-card:last-child { page-break-after: auto; }
        }
      `}</style>

      <div className="ck-noprint" style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, minWidth: 0 }}>
          <button type="button" className="ck-ib bordered" aria-label="Orqaga" title="Orqaga" onClick={back} style={{ marginTop: 2 }}><ArrowLeft size={18} /></button>
          <div style={{ minWidth: 0 }}>
            <h1 tabIndex={-1} data-page-title="" style={{ margin: 0, fontSize: 24, lineHeight: 1.25, fontWeight: 600, letterSpacing: '-0.015em', outline: 'none' }}>Stiker chop etish</h1>
            <p className="tnum" style={{ margin: '4px 0 0', fontSize: 14, color: C.muted }}>{order.invoiceNumber} · {order.client?.orgName || '—'}</p>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Button variant="sec" icon={Pencil} aria-pressed={panel === 'label'} onClick={() => setPanel((p) => (p === 'label' ? null : 'label'))}>Stiker matni</Button>
          <Button variant="sec" icon={locked ? Lock : Package} disabled={locked} aria-pressed={panel === 'boxes'} title={locked ? "Hujjat chiqarilgan — qutilar sonini o'zgartirib bo'lmaydi" : undefined} onClick={() => setPanel((p) => (p === 'boxes' ? null : 'boxes'))}>Qutilarni tahrirlash</Button>
          <Button icon={Printer} disabled={labels.length === 0} onClick={() => window.print()}>Chop etish ({labels.length} ta)</Button>
        </div>
      </div>

      {locked && (
        <div className="ck-noprint" style={{ display: 'flex', gap: 10, padding: '12px 14px', background: C.info.box, border: `1px solid ${C.info.border}`, borderRadius: 8, fontSize: 13, color: C.primaryHover }}>
          <Lock size={16} aria-hidden="true" style={{ flex: 'none', marginTop: 1 }} />
          <span>Hujjatchi bu buyurtma uchun hujjat chiqargan. Qutilar sonini o'zgartirib bo'lmaydi — stikerlarni faqat qayta chop etish mumkin.</span>
        </div>
      )}

      {panel === 'label' && <EditLabelPanel order={order} onClose={() => setPanel(null)} />}
      {panel === 'boxes' && !locked && <EditBoxesPanel order={order} onClose={() => setPanel(null)} />}

      <div className="ck-noprint" style={{ background: '#fff', border: `1px solid ${C.line}`, borderRadius: 10, display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))', gap: 16, padding: '14px 20px' }}>
        <dl style={dl}><dt style={{ fontSize: 13, color: C.muted, display: 'flex', alignItems: 'center', gap: 6 }}>Tashkilot {order.labelOrgName && <Chip tone="info" h={20} dot={false}>tahrirlangan</Chip>}</dt><dd className="ck-ell" style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>{order.labelOrgName || order.client?.orgName || '—'}</dd></dl>
        <dl style={dl}><dt style={{ fontSize: 13, color: C.muted, display: 'flex', alignItems: 'center', gap: 6 }}>Manzil {order.labelAddress && <Chip tone="info" h={20} dot={false}>tahrirlangan</Chip>}</dt><dd className="ck-ell" style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>{order.labelAddress || order.client?.address || '—'}</dd></dl>
        <dl style={dl}><dt style={{ fontSize: 13, color: C.muted }}>Faktura</dt><dd className="tnum" style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>{order.invoiceNumber}</dd></dl>
        <dl style={dl}><dt style={{ fontSize: 13, color: C.muted }}>Jami quti</dt><dd className="tnum" style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>{order.boxCount ?? labels.length} ta</dd></dl>
      </div>

      {labels.length === 0 ? (
        <div className="ck-noprint">
          <StateCard
            icon={Package}
            title={order.boxCount > 0 ? `Bu buyurtma ${order.boxCount} ta quti sifatida stikersiz yakunlangan` : "Bu buyurtma uchun quti ma'lumoti topilmadi"}
            text={order.boxCount > 0 && !locked ? "Stiker chop etish uchun «Qutilarni tahrirlash» orqali qutilarni tur bo'yicha (Sbor, Original, Xalta) taqsimlang." : null}
            action={order.boxCount > 0 && !locked ? <Button variant="sec" icon={Package} onClick={() => setPanel('boxes')}>Qutilarni tahrirlash</Button> : null}
          />
        </div>
      ) : (
        <section aria-label="Stikerlar" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div className="ck-noprint" style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
            <h2 style={{ margin: 0, fontSize: 16, fontWeight: 600 }}>Stikerlar ko'rinishi</h2>
            <span className="tnum" style={{ fontSize: 13, color: C.muted }}>6×6 sm · {labels.length} ta</span>
          </div>
          <div id="print-area" style={{ display: 'flex', flexWrap: 'wrap', gap: 16 }}>
            {labels.map((box) => <Label key={box.index} order={order} box={box} />)}
          </div>
        </section>
      )}
    </>
  );
}
