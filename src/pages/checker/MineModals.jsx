import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Printer, Package, FileSpreadsheet, ArrowRight, ArrowLeft, Check, Send, RotateCcw, Undo2, Lock, Info, CircleAlert, TriangleAlert,
} from 'lucide-react';
import { checkerAPI } from '../../api';
import { C, MONO } from './ui/tokens';
import {
  Button, Chip, Modal, ModalHead, StepsBar, ModalFoot, SubmitError, PenaltyBox, RadioCard, CheckRow, Stepper,
  ckToast, isBlocking, isInt, fTime, fDateTime, fSum, initials, fileUrl,
} from './ui/kit';
import { mineState, ST_CHIP, timerOf } from './mineUtils';

// ─────────────────────────────────────────────────────────────────────────
// "Mening buyurtmalarim" oynalari: Tekshirish va yakunlash (980),
// Qaytarish (580), E'tiroz bildirish (600). Yuborishdan oldin har doim
// tasdiqlash bosqichi bor; bloklovchi xatoda (timeout/conflict) qayta
// yuborish o'chadi va "Ro'yxatni yangilash" taklif qilinadi.
// ─────────────────────────────────────────────────────────────────────────

const KINDS = [['SBOR', 'Sbor'], ['ORIGINAL', 'Original'], ['XALTA', 'Xalta']];
export const ETIROZ_TYPES = [
  ['WRONG_QUANTITY', "Dori miqdori noto'g'ri (kam yoki ko'p)"], ['WRONG_PRODUCT', "Noto'g'ri dori olib kelindi"],
  ['WRONG_SERIES', 'Dorining seriyasi boshqa'], ['DAMAGED', 'Dori shikastlangan / yaroqsiz'],
  ['MISSING_PRODUCT', "Ro'yxatdagi mahsulot yo'q"], ['OTHER', "Boshqa sabab (qo'lda yozing)"],
];
const num = (v) => (isInt(v, 0) ? parseInt(v, 10) : 0);
const omit = (o, k) => { const c = { ...o }; delete c[k]; return c; };
const SR = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' };

function focusLater(sel) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const root = document.querySelector('[role="dialog"]');
    (root?.querySelector(sel) || root)?.focus?.();
  }));
}

const footBtn = (mobile) => (mobile ? { width: '100%' } : null);

// ── 1. Tekshirish va yakunlash ───────────────────────────────────────────
export function VerifyModal({ order: o, now, mobile, wide, onClose, onDone, onRefreshList }) {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [mode, setMode] = useState(null);
  const [raw, setRaw] = useState({ SBOR: '0', ORIGINAL: '0', XALTA: '0' });
  const [simple, setSimple] = useState('1');
  const [err, setErr] = useState('');
  const [fieldErr, setFieldErr] = useState({});
  const [busy, setBusy] = useState(false);
  const [submitErr, setSubmitErr] = useState(null);
  const blocked = submitErr && isBlocking(submitErr);

  const stt = mineState(o, now);
  const chip = ST_CHIP[stt];
  const tm = timerOf(o, now);
  const allValid = KINDS.every(([k]) => isInt(raw[k], 0));
  const total = allValid ? KINDS.reduce((a, [k]) => a + num(raw[k]), 0) : null;
  const excel = fileUrl(o.markedExcelUrl);

  const setK = (k, v) => { setRaw((r) => ({ ...r, [k]: v })); setErr(''); setFieldErr((f) => omit(f, k)); };
  const setS = (v) => { setSimple(v); setErr(''); setFieldErr((f) => omit(f, 'SIMPLE')); };

  const validate = () => {
    if (!mode) return { err: 'Yakunlash usulini tanlang.', fe: {}, focus: '[role="radio"]' };
    if (mode === 'print') {
      const fe = {};
      KINDS.forEach(([k]) => { if (!isInt(raw[k], 0)) fe[k] = '0 yoki undan katta butun son kiriting.'; });
      if (Object.keys(fe).length) return { err: '', fe, focus: '[aria-invalid="true"]' };
      if (KINDS.every(([k]) => num(raw[k]) === 0)) return { err: 'Kamida bitta tur uchun quti sonini kiriting (Sbor, Original yoki Xalta).', fe: {}, focus: '[aria-label="Sbor"]' };
    } else if (!isInt(simple, 1)) {
      return { err: '', fe: { SIMPLE: '1 yoki undan katta butun son kiriting.' }, focus: '[aria-label="Qutilar"]' };
    }
    return null;
  };

  const next = () => {
    const v = validate();
    if (v) { setErr(v.err); setFieldErr(v.fe); focusLater(v.focus); return; }
    setErr(''); setFieldErr({}); if (!blocked) setSubmitErr(null); setStep(2); focusLater('[data-autofocus]');
  };
  const back = () => { if (busy) return; if (!blocked) setSubmitErr(null); setStep(1); };

  const submit = async () => {
    if (busy || blocked) return;
    const v = validate();
    if (v) { setStep(1); setErr(v.err); setFieldErr(v.fe); focusLater(v.focus); return; }
    setBusy(true); setSubmitErr(null);
    try {
      if (mode === 'print') {
        await checkerAPI.complete(o.id, { boxes: KINDS.map(([k]) => ({ type: k, count: num(raw[k]) })).filter((r) => r.count > 0) });
        ckToast.ok(`${o.invoiceNumber} yakunlandi. Stiker chop etish sahifasi ochilmoqda…`);
        onDone();
        navigate(`/checker/print/${o.id}`);
      } else {
        await checkerAPI.complete(o.id, { boxCount: num(simple) });
        ckToast.ok(`${o.invoiceNumber} stikersiz yakunlandi (${num(simple)} ta quti).`);
        onDone();
      }
    } catch (e) {
      setBusy(false); setSubmitErr(e);
    }
  };

  const dirty = !!mode;
  const modes = [
    ['print', 'Stiker bilan', "Sbor, Original va Xalta bo'yicha qutilar sonini kiritib, quti stikerlarini chop etish", Printer],
    ['simple', 'Stikersiz', 'Faqat umumiy quti sonini kiritib yakunlash. Stiker chop etilmaydi.', Package],
  ];
  const after = mode === 'print'
    ? ["Buyurtma tekshiruvdan chiqadi va keyingi bosqichga o'tadi.", 'Quti stikerlarini chop etish sahifasi ochiladi.', "Kerak bo'lsa, quti sonlarini chop etish sahifasida tuzatish mumkin."]
    : ["Buyurtma tekshiruvdan chiqadi va keyingi bosqichga o'tadi.", 'Faqat umumiy quti soni saqlanadi, stiker yaratilmaydi.'];
  const dl = { margin: 0, display: 'grid', gridTemplateColumns: '120px minmax(0,1fr)', gap: '6px 12px', fontSize: 14 };
  const sec = { display: 'flex', flexDirection: 'column', gap: 10, paddingTop: 20, borderTop: `1px solid ${C.lineInner}` };
  const h3 = { margin: 0, fontSize: 14, fontWeight: 600 };

  const Person = ({ role, name, done }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
      <span aria-hidden="true" style={{ width: 32, height: 32, flex: 'none', borderRadius: 16, background: C.track, color: C.ink3, fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{initials(name)}</span>
      <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, lineHeight: 1.35 }}><span style={{ fontSize: 12, color: C.muted }}>{role}</span><span style={{ fontSize: 14, fontWeight: 500 }}>{name}</span></div>
      {done && <span className="tnum" style={{ marginLeft: 'auto', fontSize: 12, color: C.muted, whiteSpace: 'nowrap' }}>{done}</span>}
    </div>
  );

  return (
    <Modal onClose={onClose} busy={busy} dirty={dirty} width={980} labelledBy="dm-title" mobile={mobile} initialFocus='[role="radio"]'>
      <ModalHead
        id="dm-title" eyebrow="Tekshirish va yakunlash" title={o.invoiceNumber} client={o.client?.orgName}
        chip={<Chip tone={chip[1]}>{chip[0]}</Chip>} onClose={onClose} busy={busy}
        right={stt !== 'returned' && (
          <div role="timer" aria-label={tm.aria} style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', lineHeight: 1.25, paddingTop: 2 }}>
            <span style={{ fontSize: 12, color: C.muted }}>{tm.t.label}</span>
            <span className="tnum" style={{ fontFamily: MONO, fontSize: 20, fontWeight: 600, color: tm.t.color }}>{tm.text}</span>
          </div>
        )}
      />
      <StepsBar steps={['Qutilarni kiritish', 'Tasdiqlash']} current={step - 1} />

      {step === 1 && (
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'grid', alignItems: 'stretch', gridTemplateColumns: wide ? 'minmax(0,1fr) minmax(0,1.05fr)' : 'minmax(0,1fr)' }}>
          <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
            <section style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <h3 style={h3}>Buyurtma</h3>
              <dl style={dl}>
                <dt style={{ color: C.muted }}>Faktura</dt><dd className="tnum" style={{ margin: 0, fontWeight: 600 }}>{o.invoiceNumber}</dd>
                <dt style={{ color: C.muted }}>Shartnoma</dt><dd style={{ margin: 0 }}>{o.contractNumber || '—'}</dd>
                <dt style={{ color: C.muted }}>Lot</dt><dd style={{ margin: 0 }}>{o.lotNumber || '—'}</dd>
                <dt style={{ color: C.muted }}>Summa</dt><dd className="tnum" style={{ margin: 0 }}>{fSum(o.totalAmount)}</dd>
                <dt style={{ color: C.muted }}>Qutilar</dt><dd style={{ margin: 0 }}>{o.boxCount ? `${o.boxCount} ta quti (oldin kiritilgan)` : 'Hali kiritilmagan'}</dd>
              </dl>
            </section>
            <section style={sec}>
              <h3 style={h3}>Mijoz</h3>
              <dl style={dl}>
                <dt style={{ color: C.muted }}>Tashkilot</dt><dd style={{ margin: 0, fontWeight: 500 }}>{o.client?.orgName || '—'}</dd>
                <dt style={{ color: C.muted }}>Manzil</dt><dd style={{ margin: 0 }}>{o.client?.address || '—'}</dd>
                <dt style={{ color: C.muted }}>Telefon</dt><dd className="tnum" style={{ margin: 0 }}>{o.client?.phone || '—'}</dd>
              </dl>
            </section>
            <section style={{ ...sec, gap: 12 }}>
              <h3 style={h3}>Ijrochilar va muddat</h3>
              {o.assignedPicker?.fullName && <Person role="Picker" name={o.assignedPicker.fullName} done={o.pickingDoneAt ? `Yig'ib bo'ldi ${fTime(o.pickingDoneAt)}` : ''} />}
              {o.marker?.fullName && <Person role="Marker" name={o.marker.fullName} done={o.markingDoneAt ? `Marklab bo'ldi ${fTime(o.markingDoneAt)}` : ''} />}
              <dl style={dl}>
                <dt style={{ color: C.muted }}>Qabul qilindi</dt><dd className="tnum" style={{ margin: 0 }}>{fDateTime(o.checkingStartedAt)}</dd>
                <dt style={{ color: C.muted }}>Muddat</dt><dd className="tnum" style={{ margin: 0 }}>{fTime(o.checkingDeadline)} <span style={{ color: C.muted }}>· {o.checkingDuration ?? '—'} daqiqa berilgan</span></dd>
              </dl>
            </section>
            <section style={sec}>
              <h3 style={h3}>Hujjat</h3>
              {excel
                ? (
                  <a className="ck-btn ck-sec" href={excel} target="_blank" rel="noreferrer" style={{ alignSelf: 'flex-start', height: 40, padding: '0 14px', fontSize: 14 }}>
                    <FileSpreadsheet size={16} aria-hidden="true" /> Marking Excel faylni ochish<span style={SR}>(yangi oynada)</span>
                  </a>
                )
                : <span style={{ fontSize: 14, color: C.muted }}>Marking Excel fayli biriktirilmagan.</span>}
            </section>
          </div>

          <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0, background: C.footBg, borderLeft: wide ? `1px solid ${C.line}` : 'none', borderTop: wide ? 'none' : `1px solid ${C.line}` }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <h3 id="dm-mode-h" style={h3}>Yakunlash usuli</h3>
              <p style={{ margin: 0, fontSize: 13, color: C.muted }}>Usulni tanlang va qutilar sonini kiriting. Ma'lumotlar keyingi bosqichda tasdiqlangach yuboriladi.</p>
            </div>
            <div role="radiogroup" aria-labelledby="dm-mode-h" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 10 }}>
              {modes.map(([k, title, desc, Icon]) => (
                <RadioCard key={k} checked={mode === k} icon={Icon} title={title} desc={desc} onSelect={() => { setMode(k); setErr(''); setFieldErr({}); }} />
              ))}
            </div>

            {!mode && (
              <div style={{ padding: '20px 16px', border: `1px dashed ${C.control}`, borderRadius: 10, fontSize: 13, color: C.muted, textAlign: 'center' }}>
                Usul tanlangach, qutilar sonini kiritish maydoni shu yerda ochiladi.
              </div>
            )}

            {mode === 'print' && (
              <fieldset style={{ margin: 0, padding: 0, border: 'none', display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
                <legend style={{ padding: 0, margin: '0 0 10px', display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>Stikerlar uchun qutilar soni</span>
                  <span style={{ fontSize: 13, color: C.muted }}>Har bir tur bo'yicha alohida kiriting. Bo'lmasa 0 qoldiring.</span>
                </legend>
                {KINDS.map(([k, label]) => (
                  <BoxRow key={k} label={label} raw={raw[k]} min={0} err={fieldErr[k]} onChange={(v) => setK(k, v)} />
                ))}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', background: C.primary50, borderRadius: 8 }}>
                  <span style={{ fontSize: 14, color: C.primaryHover, fontWeight: 500 }}>Jami</span>
                  <span className="tnum" aria-live="polite" style={{ fontSize: 18, fontWeight: 600 }}>{total == null ? '—' : `${total} ta quti`}</span>
                </div>
              </fieldset>
            )}

            {mode === 'simple' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>Umumiy quti soni</span>
                  <span style={{ fontSize: 13, color: C.muted }}>Stiker yaratilmaydi. Faqat umumiy quti soni saqlanadi.</span>
                </div>
                <BoxRow label="Qutilar" raw={simple} min={1} err={fieldErr.SIMPLE} onChange={setS} />
              </div>
            )}

            {err && (
              <p role="alert" style={{ margin: 0, display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13, color: C.danger.text, fontWeight: 500 }}>
                <CircleAlert size={16} aria-hidden="true" style={{ flex: 'none', marginTop: 1 }} /><span>{err}</span>
              </p>
            )}
          </div>
        </div>
      )}

      {step === 2 && (
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 24 }}>
          <div style={{ maxWidth: 640, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <h3 tabIndex={-1} data-autofocus="" style={{ margin: 0, fontSize: 16, fontWeight: 600, outline: 'none' }}>Yakunlashdan oldin tekshiring</h3>
              <p style={{ margin: 0, fontSize: 14, color: C.ink3 }}>Ma'lumotlar to'g'ri bo'lsa, tasdiqlang. O'zgartirish uchun orqaga qayting.</p>
            </div>
            <div style={{ border: `1px solid ${C.line}`, borderRadius: 10, overflow: 'hidden' }}>
              <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: '140px minmax(0,1fr)', gap: '8px 12px', padding: '14px 16px', fontSize: 14, borderBottom: `1px solid ${C.lineInner}` }}>
                <dt style={{ color: C.muted }}>Faktura</dt><dd className="tnum" style={{ margin: 0, fontWeight: 600 }}>{o.invoiceNumber}</dd>
                <dt style={{ color: C.muted }}>Mijoz</dt><dd style={{ margin: 0 }}>{o.client?.orgName || '—'}</dd>
                <dt style={{ color: C.muted }}>Yakunlash usuli</dt>
                <dd style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 6, fontWeight: 500 }}>
                  {mode === 'print' ? <Printer size={16} color={C.ink3} aria-hidden="true" /> : <Package size={16} color={C.ink3} aria-hidden="true" />}
                  {mode === 'print' ? 'Stiker bilan' : 'Stikersiz'}
                </dd>
              </dl>
              {mode === 'print' ? (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                  <caption style={SR}>Qutilar soni turlar bo'yicha</caption>
                  <thead><tr style={{ background: C.headBg }}>
                    <th scope="col" style={{ textAlign: 'left', padding: '8px 16px', fontSize: 12, fontWeight: 600, color: C.muted }}>Stiker turi</th>
                    <th scope="col" style={{ textAlign: 'right', padding: '8px 16px', fontSize: 12, fontWeight: 600, color: C.muted }}>Qutilar</th>
                  </tr></thead>
                  <tbody>
                    {KINDS.map(([k, label]) => {
                      const c = num(raw[k]);
                      return (
                        <tr key={k} style={{ borderTop: `1px solid ${C.lineInner}` }}>
                          <th scope="row" style={{ textAlign: 'left', padding: '10px 16px', fontWeight: 500, color: c ? C.ink : C.muted }}>{label}</th>
                          <td className="tnum" style={{ textAlign: 'right', padding: '10px 16px', color: c ? C.ink : C.muted }}>{c}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot><tr style={{ borderTop: `1px solid ${C.line}`, background: C.primary50 }}>
                    <th scope="row" style={{ textAlign: 'left', padding: '12px 16px', color: C.primaryHover, fontWeight: 600 }}>Jami</th>
                    <td className="tnum" style={{ textAlign: 'right', padding: '12px 16px', fontSize: 16, fontWeight: 600 }}>{total} ta quti</td>
                  </tr></tfoot>
                </table>
              ) : (
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: '12px 16px', background: C.primary50, fontSize: 14 }}>
                  <span style={{ color: C.primaryHover, fontWeight: 600 }}>Umumiy quti soni</span>
                  <span className="tnum" style={{ fontSize: 16, fontWeight: 600 }}>{num(simple)} ta quti</span>
                </div>
              )}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <h4 style={{ margin: 0, fontSize: 14, fontWeight: 600 }}>Tasdiqlaganingizdan so'ng</h4>
              <ol style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 8 }}>
                {after.map((t, i) => (
                  <li key={t} style={{ display: 'flex', gap: 10, fontSize: 14, color: C.ink2 }}>
                    <span aria-hidden="true" style={{ width: 22, height: 22, flex: 'none', borderRadius: 11, background: C.track, color: C.ink3, fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{i + 1}</span>
                    <span style={{ paddingTop: 1 }}>{t}</span>
                  </li>
                ))}
              </ol>
            </div>
            {mode === 'print' && (
              <div style={{ display: 'flex', gap: 10, padding: '12px 14px', background: C.info.box, border: `1px solid ${C.info.border}`, borderRadius: 8, fontSize: 13, color: C.primaryHover }}>
                <Info size={16} aria-hidden="true" style={{ flex: 'none', marginTop: 1 }} />
                <span>Joriy tizimda buyurtma stikerlar chop etilishidan oldin yakunlanadi. Chop etish uzilib qolsa, stikerlarni Tarix sahifasidan qayta chop etish mumkin.</span>
              </div>
            )}
            <SubmitError error={submitErr} onRefreshList={onRefreshList} />
          </div>
        </div>
      )}

      <ModalFoot mobile={mobile} note={step === 1 ? 'Hali hech narsa yuborilmagan.' : "Yakunlangan buyurtmani bu oynadan qaytarib bo'lmaydi."} noteIcon={step === 1 ? Info : Lock}>
        {step === 1 ? (
          <>
            <Button variant="sec" h={44} onClick={onClose} style={footBtn(mobile)}>Yopish</Button>
            <Button h={44} onClick={next} style={footBtn(mobile)}>Ko'rib chiqish <ArrowRight size={16} aria-hidden="true" /></Button>
          </>
        ) : (
          <>
            <Button variant="sec" h={44} icon={ArrowLeft} onClick={back} disabled={busy} style={footBtn(mobile)}>Orqaga</Button>
            <Button h={44} icon={mode === 'print' ? Printer : Check} loading={busy} loadingLabel="Yakunlanmoqda…" disabled={blocked} onClick={submit} style={footBtn(mobile)}>
              {mode === 'print' ? 'Yakunlash va stiker chop etish' : 'Stikersiz yakunlash'}
            </Button>
          </>
        )}
      </ModalFoot>
    </Modal>
  );
}

function BoxRow({ label, raw, min, err, onChange }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '6px 6px 6px 14px', background: '#fff', borderRadius: 8, border: `1px solid ${err ? C.danger.dot : C.line}` }}>
        <span style={{ fontSize: 14, fontWeight: 500, flex: 1, minWidth: 0 }}>{label}</span>
        <Stepper raw={raw} onChange={onChange} min={min} label={label} invalid={!!err} />
      </div>
      {err && <span style={{ fontSize: 12, color: C.danger.text, paddingLeft: 2 }}>{err}</span>}
    </div>
  );
}

// ── 2. Qaytarish (Markinga / Pikingga) ───────────────────────────────────
export function ReturnModal({ order: o, initialDest, mobile, onClose, onDone, onRefreshList }) {
  const picker = o.assignedPicker?.fullName;
  const marker = o.marker?.fullName;
  const [dest, setDest] = useState(initialDest === 'picking' ? (picker ? 'picking' : 'marking') : (marker ? 'marking' : 'picking'));
  const [reason, setReason] = useState('');
  const [reasonErr, setReasonErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [submitErr, setSubmitErr] = useState(null);
  const blocked = submitErr && isBlocking(submitErr);

  const DEST = {
    marking: ['Markinga', 'Marker', marker, 'Marking', "Buyurtma uni marklagan markerning «Qaytgan buyurtmalar» sahifasiga tushadi va sizning ro'yxatingizdan chiqadi."],
    picking: ['Pikingga', 'Picker', picker, 'Picking', "Marking bosqichi butunlay o'tkazib yuboriladi. Buyurtma uni yig'gan pickerning «Qaytgan buyurtmalar» sahifasiga tushadi."],
  };
  const d = DEST[dest];

  const submit = async () => {
    if (busy || blocked) return;
    if (!reason.trim()) { setReasonErr('Qaytarish sababini kiriting.'); focusLater('#rm-reason'); return; }
    setBusy(true); setSubmitErr(null);
    try {
      if (dest === 'marking') await checkerAPI.returnToMarking(o.id, reason.trim());
      else await checkerAPI.returnToPicking(o.id, reason.trim());
      ckToast.ok(`${o.invoiceNumber} ${dest === 'marking' ? 'markinga' : 'pikingga'} qaytarildi.`);
      onDone();
    } catch (e) { setBusy(false); setSubmitErr(e); }
  };

  return (
    <Modal onClose={onClose} busy={busy} dirty={!!reason.trim()} width={580} labelledBy="rm-title" mobile={mobile} initialFocus="#rm-reason">
      <ModalHead id="rm-title" eyebrow="Buyurtmani qaytarish" title={o.invoiceNumber} client={o.client?.orgName} onClose={onClose} busy={busy} />
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <p style={{ margin: 0, fontSize: 14, color: C.ink3 }}>Buyurtma tekshiruvdan chiqariladi va tanlangan bosqichga qaytariladi.</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span id="rm-dest-h" style={{ fontSize: 14, fontWeight: 600 }}>Qayerga qaytariladi?</span>
          <div role="radiogroup" aria-labelledby="rm-dest-h" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 10 }}>
            {['marking', 'picking'].map((k) => {
              const [title, role, name] = DEST[k];
              return <RadioCard key={k} checked={dest === k} disabled={!name || busy} title={`${title} qaytarish`} desc={`${role} · ${name || 'biriktirilmagan'}`} onSelect={() => setDest(k)} />;
            })}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: '12px 14px', background: C.headBg, border: `1px solid ${C.line}`, borderRadius: 8 }}>
            <div aria-hidden="true" style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, fontWeight: 600 }}>
              <span style={{ height: 24, padding: '0 8px', borderRadius: 6, display: 'inline-flex', alignItems: 'center', background: C.info.bg, color: C.info.text }}>Tekshiruv</span>
              <ArrowRight size={14} color={C.muted} />
              <span style={{ height: 24, padding: '0 8px', borderRadius: 6, display: 'inline-flex', alignItems: 'center', background: C.warning.bg, color: C.warning.text }}>{d[3]}</span>
            </div>
            <p style={{ margin: 0, fontSize: 13, color: C.ink2 }}>{d[4]}</p>
          </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <label htmlFor="rm-reason" style={{ fontSize: 14, fontWeight: 600 }}>Qaytarish sababi <span aria-hidden="true" style={{ color: C.danger.text }}>*</span><span style={SR}>(majburiy)</span></label>
          <textarea
            id="rm-reason" rows={4} className={`ck-in ${reasonErr ? 'invalid' : ''}`} aria-required="true" aria-invalid={!!reasonErr || undefined}
            aria-describedby="rm-reason-hint rm-reason-err" value={reason} disabled={busy}
            onChange={(e) => { setReason(e.target.value); setReasonErr(''); }}
            placeholder="Masalan: mahsulot noto'g'ri belgilangan, seriya raqami mos emas"
          />
          {reasonErr && <span id="rm-reason-err" style={{ fontSize: 12, color: C.danger.text }}>{reasonErr}</span>}
          <span id="rm-reason-hint" style={{ fontSize: 12, color: C.muted }}>Nima noto'g'ri ekanini va qaysi mahsulotga tegishli ekanini aniq yozing.</span>
        </div>
        <div style={{ display: 'flex', gap: 10, padding: '12px 14px', background: C.warning.box, border: `1px solid ${C.warning.border}`, borderRadius: 8, fontSize: 13, color: C.warning.text }}>
          <TriangleAlert size={16} aria-hidden="true" style={{ flex: 'none', marginTop: 1 }} />
          <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}><b style={{ fontWeight: 600 }}>5 ball jarima</b><span><b style={{ fontWeight: 600 }}>{d[2] || '—'}</b>ga 5 ball jarima yoziladi.</span></span>
        </div>
        <SubmitError error={submitErr} onRefreshList={onRefreshList} />
      </div>
      <ModalFoot mobile={mobile} note="Qaytarilgan buyurtma ro'yxatingizdan chiqadi." noteIcon={Info}>
        <Button variant="sec" h={44} onClick={onClose} disabled={busy} style={footBtn(mobile)}>Bekor qilish</Button>
        <Button variant="dng" h={44} icon={dest === 'marking' ? RotateCcw : Undo2} loading={busy} loadingLabel="Qaytarilmoqda…" disabled={blocked} onClick={submit} style={footBtn(mobile)}>
          {d[0]} qaytarish
        </Button>
      </ModalFoot>
    </Modal>
  );
}

// ── 3. E'tiroz bildirish ─────────────────────────────────────────────────
export function EtirozModal({ order: o, mobile, onClose, onDone, onRefreshList }) {
  const picker = o.assignedPicker?.fullName;
  const marker = o.marker?.fullName;
  const [step, setStep] = useState(1);
  const [target, setTarget] = useState(picker ? 'PICKER' : 'MARKER');
  const [types, setTypes] = useState([]);
  const [comment, setComment] = useState('');
  const [fieldErr, setFieldErr] = useState({});
  const [busy, setBusy] = useState(false);
  const [submitErr, setSubmitErr] = useState(null);
  const blocked = submitErr && isBlocking(submitErr);

  const targetName = (target === 'PICKER' ? picker : marker) || 'Tanlangan xodim';
  const targetRole = target === 'PICKER' ? 'Picker' : 'Marker';

  const validate = () => {
    const fe = {};
    if (!types.length) fe.TYPES = 'Kamida bitta sababni tanlang.';
    if (types.includes('OTHER') && !comment.trim()) fe.COMMENT = '«Boshqa sabab» tanlanganda izoh yozish majburiy.';
    return Object.keys(fe).length ? fe : null;
  };
  const next = () => {
    const fe = validate();
    if (fe) { setFieldErr(fe); focusLater(fe.TYPES ? '[role="checkbox"]' : '#em-comment'); return; }
    setFieldErr({}); if (!blocked) setSubmitErr(null); setStep(2); focusLater('[data-autofocus]');
  };
  const back = () => { if (busy) return; if (!blocked) setSubmitErr(null); setStep(1); };
  const toggle = (k) => {
    const on = types.includes(k);
    setTypes((cur) => (cur.includes(k) ? cur.filter((x) => x !== k) : [...cur, k]));
    setFieldErr((f) => omit(on && k === 'OTHER' ? omit(f, 'COMMENT') : f, 'TYPES'));
  };

  const submit = async () => {
    if (busy || blocked) return;
    const fe = validate();
    if (fe) { setStep(1); setFieldErr(fe); return; }
    setBusy(true); setSubmitErr(null);
    try {
      await checkerAPI.raiseEtirov(o.id, { target, types, comment: comment.trim() || undefined });
      ckToast.ok(`${o.invoiceNumber} bo'yicha e'tiroz yuborildi.`);
      onDone();
    } catch (e) { setBusy(false); setSubmitErr(e); }
  };

  const selLabels = ETIROZ_TYPES.filter(([k]) => types.includes(k)).map(([, l]) => l);

  return (
    <Modal onClose={onClose} busy={busy} dirty={types.length > 0 || !!comment.trim()} width={600} labelledBy="em-title" mobile={mobile} initialFocus='[role="radio"][aria-checked="true"]'>
      <ModalHead id="em-title" eyebrow="E'tiroz bildirish" title={o.invoiceNumber} client={o.client?.orgName} onClose={onClose} busy={busy} />
      <StepsBar steps={["Ma'lumot", 'Tasdiqlash']} current={step - 1} />

      {step === 1 && (
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 18 }}>
          <p style={{ margin: 0, fontSize: 14, color: C.ink3 }}>Buyurtma qaytarilmaydi, tekshiruv davom etadi. E'tiroz tanlangan xodimga yuboriladi.</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span id="em-target-h" style={{ fontSize: 14, fontWeight: 600 }}>Kimga?</span>
            <div role="radiogroup" aria-labelledby="em-target-h" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 10 }}>
              {[['PICKER', 'Picker', picker], ['MARKER', 'Marker', marker]].map(([k, role, name]) => (
                <button key={k} type="button" role="radio" aria-checked={target === k} disabled={!name} className="ck-radio" onClick={() => setTarget(k)}>
                  <span aria-hidden="true" style={{ width: 18, height: 18, flex: 'none', marginTop: 1, borderRadius: '50%', border: target === k ? `5px solid ${C.primary}` : `1.5px solid ${C.disabled}`, background: '#fff' }} />
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
                    <span style={{ fontSize: 12, color: C.muted }}>{role}</span>
                    <span style={{ fontSize: 14, fontWeight: 500 }}>{name || 'biriktirilmagan'}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
          <fieldset aria-describedby="em-types-err" style={{ margin: 0, padding: 0, border: 'none', display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
            <legend style={{ padding: 0, margin: '0 0 8px', fontSize: 14, fontWeight: 600 }}>
              Sabab(lar) <span aria-hidden="true" style={{ color: C.danger.text }}>*</span> <span style={{ color: C.muted, fontWeight: 400, fontSize: 13 }}>· bir nechtasini tanlash mumkin</span>
            </legend>
            {ETIROZ_TYPES.map(([k, label]) => (
              <CheckRow key={k} checked={types.includes(k)} invalid={!!fieldErr.TYPES} label={label} onToggle={() => toggle(k)} />
            ))}
            {fieldErr.TYPES && <span id="em-types-err" role="alert" style={{ fontSize: 12, color: C.danger.text }}>{fieldErr.TYPES}</span>}
          </fieldset>
          {types.includes('OTHER') && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <label htmlFor="em-comment" style={{ fontSize: 14, fontWeight: 600 }}>Izoh <span aria-hidden="true" style={{ color: C.danger.text }}>*</span><span style={SR}>(majburiy)</span></label>
              <textarea
                id="em-comment" rows={3} className={`ck-in ${fieldErr.COMMENT ? 'invalid' : ''}`} aria-required="true" aria-invalid={!!fieldErr.COMMENT || undefined}
                aria-describedby="em-comment-err" value={comment}
                onChange={(e) => { setComment(e.target.value); setFieldErr((f) => omit(f, 'COMMENT')); }}
                placeholder="«Boshqa sabab»ni batafsil yozing"
              />
              {fieldErr.COMMENT && <span id="em-comment-err" style={{ fontSize: 12, color: C.danger.text }}>{fieldErr.COMMENT}</span>}
            </div>
          )}
          <PenaltyBox name={targetName} />
        </div>
      )}

      {step === 2 && (
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <h3 tabIndex={-1} data-autofocus="" style={{ margin: 0, fontSize: 16, fontWeight: 600, outline: 'none' }}>Yuborishdan oldin tekshiring</h3>
            <p style={{ margin: 0, fontSize: 14, color: C.ink3 }}>Yuborilgan e'tirozni bekor qilib bo'lmaydi.</p>
          </div>
          <dl style={{ margin: 0, display: 'grid', gridTemplateColumns: '110px minmax(0,1fr)', gap: '10px 12px', padding: '14px 16px', border: `1px solid ${C.line}`, borderRadius: 10, fontSize: 14 }}>
            <dt style={{ color: C.muted }}>Kimga</dt><dd style={{ margin: 0 }}><span style={{ color: C.muted }}>{targetRole} ·</span> <b style={{ fontWeight: 600 }}>{targetName}</b></dd>
            <dt style={{ color: C.muted }}>Sabablar</dt>
            <dd style={{ margin: 0 }}><ul style={{ margin: 0, padding: '0 0 0 18px', display: 'flex', flexDirection: 'column', gap: 4 }}>{selLabels.map((l) => <li key={l}>{l}</li>)}</ul></dd>
            {comment.trim() && (<><dt style={{ color: C.muted }}>Izoh</dt><dd style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{comment.trim()}</dd></>)}
          </dl>
          <PenaltyBox name={targetName} />
          <SubmitError error={submitErr} onRefreshList={onRefreshList} />
        </div>
      )}

      <ModalFoot mobile={mobile} note={step === 1 ? 'Hali hech narsa yuborilmagan.' : "Yuborilgan e'tirozni bekor qilib bo'lmaydi."} noteIcon={step === 1 ? Info : Lock}>
        {step === 1 ? (
          <>
            <Button variant="sec" h={44} onClick={onClose} style={footBtn(mobile)}>Bekor qilish</Button>
            <Button h={44} onClick={next} style={footBtn(mobile)}>Davom etish <ArrowRight size={16} aria-hidden="true" /></Button>
          </>
        ) : (
          <>
            <Button variant="sec" h={44} icon={ArrowLeft} onClick={back} disabled={busy} style={footBtn(mobile)}>Orqaga</Button>
            <Button variant="dng" h={44} icon={Send} loading={busy} loadingLabel="Yuborilmoqda…" disabled={blocked} onClick={submit} style={footBtn(mobile)}>
              E'tiroz yuborish{types.length > 1 ? ` (${types.length} ta sabab)` : ''}
            </Button>
          </>
        )}
      </ModalFoot>
    </Modal>
  );
}

