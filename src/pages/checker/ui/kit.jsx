import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import {
  RefreshCw, Search, X, Minus, Plus, Check, CircleAlert, CircleCheck, WifiOff, ServerCrash, LockKeyhole,
  TimerOff, LogIn, TriangleAlert, Info, Lock,
} from 'lucide-react';
import { C, FONT, MONO, SHADOW, CHIP } from './tokens';
import { FILE_BASE_URL } from '../../../api/axios';

// ─────────────────────────────────────────────────────────────────────────
// Checker paneli umumiy komponentlari ("Checker UI Kit"). Layout — inline
// style; hover/focus — .ck-shell ichida scope qilingan ck-* klasslar.
// ─────────────────────────────────────────────────────────────────────────

export const CK_CSS = `
.ck-shell{font-family:${FONT};font-size:14px;line-height:1.5;color:${C.ink};-webkit-font-smoothing:antialiased}
.ck-shell *{box-sizing:border-box}
.ck-shell button,.ck-shell input,.ck-shell select,.ck-shell textarea{font-family:inherit}
.ck-shell .tnum{font-variant-numeric:tabular-nums}
.ck-shell *:focus-visible{outline:2px solid ${C.primary};outline-offset:2px}
.ck-shell input:focus,.ck-shell textarea:focus,.ck-shell select:focus{border-color:${C.primary}!important;outline:none}
.ck-shell .ck-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;border-radius:8px;cursor:pointer;white-space:nowrap;transition:background .12s,border-color .12s,color .12s;text-decoration:none}
.ck-shell .ck-pri{background:${C.primary};border:none;color:#fff;font-weight:600}
.ck-shell .ck-pri:hover:not(:disabled){background:${C.primaryHover}}
.ck-shell .ck-sec{background:#fff;border:1px solid ${C.control};color:${C.ink};font-weight:500}
.ck-shell .ck-sec:hover:not(:disabled){background:${C.canvas};border-color:${C.controlHover}}
.ck-shell .ck-ghost{background:transparent;border:none;color:${C.ink3};font-weight:500}
.ck-shell .ck-ghost:hover:not(:disabled){background:${C.ghostHover}}
.ck-shell .ck-dng{background:${C.danger.btn};border:none;color:#fff;font-weight:600}
.ck-shell .ck-dng:hover:not(:disabled){background:${C.danger.btnHover}}
.ck-shell .ck-btn:disabled:not(.is-busy){background:#E9EEF3;color:${C.disabled};border-color:#E9EEF3;cursor:not-allowed}
.ck-shell .ck-ghost:disabled:not(.is-busy){background:transparent}
.ck-shell .ck-btn.is-busy{opacity:.72;cursor:progress}
.ck-shell .ck-ib{display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;flex:none;border-radius:8px;background:transparent;border:none;color:${C.muted};cursor:pointer}
.ck-shell .ck-ib:hover:not(:disabled){background:${C.ghostHover};color:${C.ink}}
.ck-shell .ck-ib:disabled{color:${C.disabled};cursor:not-allowed}
.ck-shell .ck-ib.bordered{border:1px solid ${C.control};color:${C.ink3}}
.ck-shell .ck-in{height:40px;border:1px solid ${C.control};border-radius:8px;background:#fff;color:${C.ink};font-size:14px;padding:0 12px;width:100%}
.ck-shell .ck-in:hover:not(:disabled){border-color:${C.controlHover}}
.ck-shell .ck-in.invalid{border-color:${C.danger.dot}!important;box-shadow:0 0 0 3px rgba(220,69,69,0.12)}
.ck-shell textarea.ck-in{height:auto;padding:10px 12px;line-height:1.5;resize:vertical}
.ck-shell .ck-seg{height:34px;padding:0 12px;border:none;border-radius:6px;background:transparent;color:${C.ink3};font-size:13px;font-weight:500;cursor:pointer;display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.ck-shell .ck-seg[aria-pressed="true"]{background:#fff;color:${C.ink};box-shadow:${SHADOW.seg}}
.ck-shell .ck-step{width:44px;height:44px;border:none;background:${C.headBg};color:${C.ink3};display:flex;align-items:center;justify-content:center;cursor:pointer}
.ck-shell .ck-step:hover:not(:disabled){background:${C.lineInner}}
.ck-shell .ck-step:disabled{color:${C.disabled};cursor:not-allowed}
.ck-shell .ck-row:hover{background:${C.footBg}}
.ck-shell .ck-link{color:${C.primary};text-decoration:none}
.ck-shell .ck-link:hover{color:${C.primaryHover};text-decoration:underline}
.ck-shell .ck-radio{position:relative;display:flex;gap:12px;align-items:flex-start;text-align:left;padding:14px;border-radius:10px;min-height:56px;border:1px solid ${C.control};background:#fff;cursor:pointer;width:100%;color:${C.ink}}
.ck-shell .ck-radio:hover:not(:disabled){border-color:${C.primary}}
.ck-shell .ck-radio[aria-checked="true"]{border-color:${C.primary};box-shadow:0 0 0 1px ${C.primary};background:${C.info.box}}
.ck-shell .ck-radio:disabled{opacity:.5;cursor:not-allowed}
.ck-shell .ck-check{display:flex;align-items:center;gap:10px;min-height:44px;padding:8px 12px;border-radius:8px;border:1px solid ${C.line};background:#fff;cursor:pointer;text-align:left;width:100%;color:${C.ink};font-size:14px}
.ck-shell .ck-check[aria-checked="true"]{border-color:${C.primary};background:${C.info.box}}
.ck-shell .ck-check.invalid{border-color:${C.danger.dot}}
.ck-shell .ck-clamp3{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.ck-shell .ck-clamp4{display:-webkit-box;-webkit-line-clamp:4;-webkit-box-orient:vertical;overflow:hidden}
.ck-shell .ck-ell{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ck-shell .ck-nav{color:${C.ink2};font-weight:500;background:transparent;transition:background .12s}
.ck-shell .ck-nav:hover{background:${C.canvas};text-decoration:none;color:${C.ink2}}
.ck-shell .ck-nav.active{background:${C.primary50};color:${C.primaryHover};font-weight:600}
.ck-shell .ck-nav.active:hover{background:#E6EDF6;color:${C.primaryHover}}
.ck-shell .ck-navbtn:hover{background:${C.canvas}!important;color:${C.ink}!important}
.ck-shell .ck-logout:hover{background:${C.danger.box}!important}
.ck-shell .ck-menuitem{width:100%;height:44px;display:flex;align-items:center;gap:10px;padding:0 14px;border:none;background:#fff;color:${C.ink};font-size:14px;font-weight:500;cursor:pointer;text-align:left}
.ck-shell .ck-menuitem:hover:not(:disabled){background:${C.canvas}}
.ck-shell .ck-menuitem:disabled{color:${C.disabled};cursor:not-allowed}
@media print{.ck-noprint{display:none!important}}
@keyframes ckspin{to{transform:rotate(360deg)}}
@keyframes ckpulse{0%,100%{opacity:1}50%{opacity:.55}}
.ck-shell .ck-skel{animation:ckpulse 1.4s ease-in-out infinite}
@media (prefers-reduced-motion: reduce){.ck-shell *{animation-duration:.01ms!important;transition:none!important}}
`;

// ── Formatlar (Asia/Tashkent, 24 soat) ───────────────────────────────────
const TZ = 'Asia/Tashkent';
const partsOf = (d) => {
  const p = {};
  new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
    .formatToParts(new Date(d)).forEach((x) => { p[x.type] = x.value; });
  if (p.hour === '24') p.hour = '00';
  return p;
};
export const fTime = (d, sec = false) => { if (!d) return '—'; const p = partsOf(d); return `${p.hour}:${p.minute}${sec ? `:${p.second}` : ''}`; };
export const fDate = (d) => { if (!d) return '—'; const p = partsOf(d); return `${p.day}.${p.month}.${p.year}`; };
export const fDateTime = (d) => (d ? `${fDate(d)}, ${fTime(d)}` : '—');
export const dayKey = (d) => { const p = partsOf(d); return `${p.year}-${p.month}-${p.day}`; };
export const fWait = (ms) => {
  const m = Math.max(0, Math.floor(ms / 60000));
  if (m < 60) return `${m} daq`;
  return `${Math.floor(m / 60)} soat ${m % 60} daq`;
};
export const fSum = (n) => {
  if (n == null || Number.isNaN(Number(n))) return '—';
  const v = Math.round(Number(n) * 100) / 100;
  const [i, f] = Math.abs(v).toFixed(2).split('.');
  return `${v < 0 ? '−' : ''}${i.replace(/\B(?=(\d{3})+(?!\d))/g, ' ')}${f !== '00' ? `,${f}` : ''} so'm`;
};
export const initials = (name) => (name || '').split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]).join('').toUpperCase() || '—';

// ── Xato turini aniqlash (sahifa va modal xatolari uchun) ────────────────
export function errorKind(e) {
  if (!e) return 'server';
  if (e.code === 'ECONNABORTED' || /timeout/i.test(e.message || '')) return 'timeout';
  if (!e.response) return 'network';
  const s = e.response.status;
  if (s === 401) return 'auth';
  if (s === 409 || s === 403) return 'conflict';
  return 'server';
}
export const serverMsg = (e) => e?.response?.data?.message || null;

// ── Tugmalar ─────────────────────────────────────────────────────────────
export function Button({ variant = 'pri', h = 40, icon: Icon, iconSize = 16, loading, loadingLabel, children, className = '', style, type = 'button', ...rest }) {
  const spinColor = variant === 'pri' || variant === 'dng' ? '#fff' : C.primary;
  const spinTrack = variant === 'pri' || variant === 'dng' ? 'rgba(255,255,255,.35)' : '#CBD5E1';
  return (
    <button
      type={type}
      className={`ck-btn ck-${variant} ${loading ? 'is-busy' : ''} ${className}`}
      aria-busy={loading || undefined}
      style={{ height: h, padding: h >= 44 ? '0 18px' : '0 16px', fontSize: 14, ...style }}
      {...rest}
      disabled={rest.disabled || loading}
    >
      {loading ? <Spinner color={spinColor} track={spinTrack} /> : Icon ? <Icon size={iconSize} strokeWidth={1.75} aria-hidden="true" /> : null}
      {loading && loadingLabel ? loadingLabel : children}
    </button>
  );
}

export function Spinner({ size = 14, color = C.primary, track = '#CBD5E1' }) {
  return <span aria-hidden="true" style={{ width: size, height: size, flex: 'none', borderRadius: '50%', border: `2px solid ${track}`, borderTopColor: color, animation: 'ckspin .8s linear infinite', display: 'inline-block' }} />;
}

// ── Holat chipi ──────────────────────────────────────────────────────────
export function Chip({ tone = 'neutral', children, h = 22, icon: Icon, dot = true, style }) {
  const [bg, fg, d] = CHIP[tone] || CHIP.neutral;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: h, padding: '0 8px', borderRadius: 6, background: bg, color: fg, fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap', flex: 'none', ...style }}>
      {Icon ? <Icon size={13} aria-hidden="true" /> : dot && d ? <span aria-hidden="true" style={{ width: 6, height: 6, borderRadius: 3, background: d }} /> : null}
      {children}
    </span>
  );
}

// ── Qidiruv ──────────────────────────────────────────────────────────────
export function SearchField({ value, onChange, placeholder = "Faktura yoki mijoz bo'yicha qidirish", style }) {
  return (
    <label style={{ position: 'relative', display: 'flex', alignItems: 'center', flex: '1 1 260px', maxWidth: 380, ...style }}>
      <Search size={16} aria-hidden="true" style={{ position: 'absolute', left: 12, color: C.muted, pointerEvents: 'none' }} />
      <input
        type="search"
        className="ck-in"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        style={{ paddingLeft: 36, paddingRight: value ? 38 : 12 }}
      />
      {value && (
        <button type="button" className="ck-ib" aria-label="Qidiruvni tozalash" title="Qidiruvni tozalash" onClick={() => onChange('')} style={{ position: 'absolute', right: 6, width: 28, height: 28 }}>
          <X size={14} />
        </button>
      )}
    </label>
  );
}

// ── Segment filtr ────────────────────────────────────────────────────────
export function Segmented({ label, options, value, onChange }) {
  return (
    <div role="group" aria-label={label} style={{ display: 'inline-flex', flexWrap: 'wrap', gap: 2, padding: 3, background: C.track, borderRadius: 8 }}>
      {options.map((o) => (
        <button key={o.value} type="button" className="ck-seg" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}{o.count != null && <span className="tnum" style={{ fontSize: 12, color: C.muted }}>{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

// ── Saralash (Tartib) ────────────────────────────────────────────────────
export function SortSelect({ value, onChange, options }) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 'auto', fontSize: 13, color: C.muted }}>
      Tartib
      <select className="ck-in" value={value} onChange={(e) => onChange(e.target.value)} style={{ width: 'auto', minWidth: 190, cursor: 'pointer' }}>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
}

// ── Qadamlovchi (−  n  +) ───────────────────────────────────────────────
// raw — string qiymat (foydalanuvchi bo'sh qoldirishi mumkin), onChange(raw)
export function Stepper({ id, raw, onChange, min = 0, label, invalid, inputRef, disabled }) {
  const n = /^\d+$/.test(String(raw)) ? parseInt(raw, 10) : null;
  return (
    <div style={{ display: 'inline-flex', border: `1px solid ${invalid ? C.danger.dot : C.control}`, borderRadius: 8, overflow: 'hidden', flex: 'none' }}>
      <button type="button" className="ck-step" aria-label={`${label} sonini kamaytirish`} disabled={disabled || n == null || n <= min} onClick={() => onChange(String(Math.max(min, (n ?? min) - 1)))}>
        <Minus size={18} />
      </button>
      <input
        ref={inputRef}
        id={id}
        inputMode="numeric"
        aria-label={label}
        aria-invalid={invalid || undefined}
        disabled={disabled}
        value={raw}
        onFocus={(e) => e.target.select()}
        onChange={(e) => onChange(e.target.value.replace(/\s+/g, ''))}
        className="tnum"
        style={{ width: 72, height: 44, border: 'none', borderLeft: `1px solid ${C.line}`, borderRight: `1px solid ${C.line}`, textAlign: 'center', fontSize: 16, fontWeight: 600, color: C.ink, outline: 'none', background: '#fff' }}
      />
      <button type="button" className="ck-step" aria-label={`${label} sonini oshirish`} disabled={disabled} onClick={() => onChange(String((n ?? min) + 1))}>
        <Plus size={18} />
      </button>
    </div>
  );
}
export const isInt = (raw, min) => /^\d+$/.test(String(raw)) && parseInt(raw, 10) >= min;

// ── Radio karta / Checkbox qator ─────────────────────────────────────────
export function RadioCard({ checked, onSelect, disabled, icon: Icon, title, desc }) {
  return (
    <button type="button" role="radio" aria-checked={checked} disabled={disabled} className="ck-radio" onClick={onSelect}>
      <span aria-hidden="true" style={{ width: 18, height: 18, flex: 'none', marginTop: 1, borderRadius: '50%', border: checked ? `5px solid ${C.primary}` : `1.5px solid ${C.disabled}`, background: '#fff' }} />
      <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, fontWeight: 600 }}>{Icon && <Icon size={16} aria-hidden="true" style={{ color: C.ink3 }} />}{title}</span>
        {desc && <span style={{ fontSize: 13, color: C.muted, lineHeight: 1.45 }}>{desc}</span>}
      </span>
    </button>
  );
}

export function CheckRow({ checked, onToggle, label, invalid, disabled }) {
  return (
    <button type="button" role="checkbox" aria-checked={checked} disabled={disabled} className={`ck-check ${invalid ? 'invalid' : ''}`} onClick={onToggle}>
      <span aria-hidden="true" style={{ width: 18, height: 18, flex: 'none', borderRadius: 4, border: checked ? 'none' : `1.5px solid ${C.disabled}`, background: checked ? C.primary : '#fff', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {checked && <Check size={13} strokeWidth={3} />}
      </span>
      {label}
    </button>
  );
}

// ── Sahifa sarlavhasi ────────────────────────────────────────────────────
export function PageHeader({ title, subtitle, meta, onRefresh, refreshing }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
      <div style={{ minWidth: 0 }}>
        <h1 tabIndex={-1} data-page-title="" style={{ margin: 0, fontSize: 24, lineHeight: 1.25, fontWeight: 600, letterSpacing: '-0.015em', outline: 'none' }}>{title}</h1>
        {subtitle && <p style={{ margin: '4px 0 0', fontSize: 14, color: C.muted }}>{subtitle}</p>}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        {meta && <span className="tnum" aria-live="polite" style={{ fontSize: 12, color: C.muted }}>{meta}</span>}
        {onRefresh && (
          <Button variant="sec" icon={RefreshCw} loading={refreshing} loadingLabel="Yangilanmoqda" onClick={onRefresh}>Yangilash</Button>
        )}
      </div>
    </div>
  );
}

export function metaLine({ isLoading, isError, isFetching, dataUpdatedAt, errorUpdatedAt, prefix }) {
  if (isFetching && !isLoading) return 'Yangilanmoqda…';
  if (isLoading) return 'Yuklanmoqda…';
  if (isError && !dataUpdatedAt) return `So'nggi urinish ${fTime(errorUpdatedAt || Date.now(), true)}`;
  return `${prefix ? `${prefix} · ` : ''}Yangilandi ${fTime(dataUpdatedAt, true)}`;
}

// ── KPI qatori ───────────────────────────────────────────────────────────
export function KpiStrip({ items, min = 200 }) {
  return (
    <div style={{ background: '#fff', border: `1px solid ${C.line}`, borderRadius: 10, display: 'grid', gridTemplateColumns: `repeat(auto-fit,minmax(${min}px,1fr))`, overflow: 'hidden' }}>
      {items.map((it, i) => (
        <div key={it.label} style={{ padding: '14px 20px', borderLeft: i ? `1px solid ${C.lineInner}` : 'none', minWidth: 0 }}>
          <div style={{ fontSize: 13, color: C.muted }}>{it.label}</div>
          <div className="tnum" style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 22, lineHeight: 1.3, fontWeight: 600, color: it.color || C.ink }}>{it.value}</span>
            {it.extra && <span style={{ fontSize: 13, fontWeight: 500, color: C.ink3 }}>{it.extra}</span>}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Bo'sh / xato holat kartalari ─────────────────────────────────────────
export function StateCard({ icon: Icon, title, text, action, danger, role, pad = '64px 24px', bare }) {
  const inner = (
    <div role={role} style={{ padding: pad, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 8 }}>
      <span style={{ width: 52, height: 52, borderRadius: 26, background: danger ? C.danger.bg : C.ghostHover, color: danger ? C.danger.dot : C.ink3, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 4 }}>
        <Icon size={24} strokeWidth={1.75} aria-hidden="true" />
      </span>
      <span style={{ fontSize: 17, fontWeight: 600 }}>{title}</span>
      {text && <span style={{ fontSize: 14, color: C.muted, maxWidth: 440 }}>{text}</span>}
      {action && <div style={{ marginTop: 8 }}>{action}</div>}
    </div>
  );
  return bare ? inner : <div style={{ background: '#fff', border: `1px solid ${C.line}`, borderRadius: 10 }}>{inner}</div>;
}

const ERRORS = {
  network: [WifiOff, "Serverga ulanib bo'lmadi", "Internet aloqasini tekshirib, qayta urinib ko'ring. Bu ro'yxat bo'sh degani emas.", () => 'Network Error'],
  server: [ServerCrash, 'Serverda xatolik yuz berdi', "Server so'rovni bajara olmadi. Bu ro'yxat bo'sh degani emas, ma'lumotlar hozircha olinmadi.", (ep, st) => `GET ${ep} · ${st || 500}`],
  auth: [LockKeyhole, 'Sessiya muddati tugagan', 'Davom etish uchun tizimga qaytadan kiring. Ochiq buyurtmalaringiz saqlanib qoladi.', (ep) => `GET ${ep} · 401`],
  timeout: [TimerOff, 'Server javob bermadi', "So'rov belgilangan vaqt ichida yakunlanmadi. Birozdan keyin qayta urinib ko'ring.", () => 'ECONNABORTED · timeout'],
};

export function ErrorCard({ error, endpoint, onRetry, onRelogin, bare }) {
  let kind = errorKind(error);
  if (kind === 'conflict') kind = 'server';
  const [Icon, title, text, code] = ERRORS[kind];
  return (
    <StateCard
      bare={bare}
      role="alert"
      danger
      icon={Icon}
      title={title}
      pad="56px 24px"
      text={(
        <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
          {text}
          <code style={{ fontFamily: MONO, fontSize: 12, color: C.ink3, background: C.canvas, border: `1px solid ${C.line}`, borderRadius: 6, padding: '4px 8px' }}>{code(endpoint, error?.response?.status)}</code>
        </span>
      )}
      action={kind === 'auth'
        ? <Button icon={LogIn} onClick={onRelogin} style={{ padding: '0 20px' }}>Qayta kirish</Button>
        : <Button icon={RefreshCw} onClick={onRetry} style={{ padding: '0 20px' }}>Qayta urinish</Button>}
    />
  );
}

// Ma'lumot bor, lekin yangilash muvaffaqiyatsiz — eski ma'lumot ko'rsatiladi
export function StaleBanner({ at, onRetry }) {
  return (
    <div role="alert" style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 16px', background: C.warning.box, border: `1px solid ${C.warning.border}`, borderRadius: 10, color: C.warning.text, flexWrap: 'wrap' }}>
      <TriangleAlert size={18} aria-hidden="true" style={{ flex: 'none' }} />
      <span style={{ flex: 1, minWidth: 220, fontSize: 14 }}>Ro'yxatni yangilab bo'lmadi (tarmoq xatosi). Ko'rsatilgan ma'lumotlar {fTime(at, true)} holatiga ko'ra.</span>
      <button type="button" className="ck-btn" onClick={onRetry} style={{ height: 36, padding: '0 14px', background: '#fff', border: `1px solid ${C.warning.btnBorder}`, color: C.warning.text, fontSize: 13, fontWeight: 600 }}>Qayta urinish</button>
    </div>
  );
}

export function Skel({ w = '100%', h = 10, bg = C.skel2, r = 4, style }) {
  return <span aria-hidden="true" style={{ display: 'block', width: w, height: h, background: bg, borderRadius: r, ...style }} />;
}

// ── Modal (fokus tuzog'i, inert fon, Esc, fokusni qaytarish) ─────────────
const FOCUSABLE = 'button:not([disabled]),[href],input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

export function Modal({ onClose, busy, dirty, width = 580, labelledBy, mobile, initialFocus, children }) {
  const ref = useRef(null);
  const closeRef = useRef(onClose); closeRef.current = onClose;
  const busyRef = useRef(busy); busyRef.current = busy;
  useEffect(() => {
    const prev = document.activeElement;
    const node = ref.current;
    const target = (initialFocus && node?.querySelector(initialFocus)) || node?.querySelector('[data-autofocus]') || node?.querySelector(FOCUSABLE);
    target?.focus();
    const shell = document.getElementById('ck-app');
    if (shell) shell.inert = true;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => {
      if (e.key === 'Escape') { if (!busyRef.current) { e.stopPropagation(); closeRef.current?.(); } return; }
      if (e.key !== 'Tab' || !node) return;
      const els = [...node.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
      if (!els.length) return;
      const a = els[0]; const z = els[els.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('keydown', onKey, true);
      if (shell) shell.inert = false;
      document.body.style.overflow = prevOverflow;
      // Fokus: ochgan tugma → kartaning asosiy tugmasi → sahifa sarlavhasi
      if (prev && document.contains(prev) && typeof prev.focus === 'function') prev.focus();
      else (document.querySelector('[data-card-primary]') || document.querySelector('[data-page-title]'))?.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return createPortal(
    <div
      className="ck-shell"
      style={{ position: 'fixed', inset: 0, zIndex: 90, background: 'rgba(23,35,52,.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: mobile ? 0 : 24 }}
      onMouseDown={(e) => { if (e.target === e.currentTarget && !busy && !dirty) onClose(); }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        style={{
          width: '100%', maxWidth: mobile ? '100%' : width, height: mobile ? '100%' : 'auto', maxHeight: mobile ? '100%' : 'calc(100vh - 48px)',
          background: '#fff', borderRadius: mobile ? 0 : 12, boxShadow: SHADOW.modal, display: 'flex', flexDirection: 'column', overflow: 'hidden',
        }}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}

export function ModalHead({ id, eyebrow, title, chip, client, right, onClose, busy }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16, padding: '16px 24px', borderBottom: `1px solid ${C.line}`, flex: 'none' }}>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div style={{ fontSize: 12, fontWeight: 500, color: C.muted }}>{eyebrow}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <h2 id={id} className="tnum" style={{ margin: 0, fontSize: 20, lineHeight: 1.3, fontWeight: 600, letterSpacing: '-0.01em' }}>{title}</h2>
          {chip}
        </div>
        {client && <div className="ck-ell" style={{ fontSize: 14, color: C.ink3 }}>{client}</div>}
      </div>
      {right}
      <button type="button" className="ck-ib" aria-label="Yopish" title="Yopish" onClick={onClose} disabled={busy}><X size={20} /></button>
    </div>
  );
}

export function StepsBar({ steps, current }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 24px', background: C.footBg, borderBottom: `1px solid ${C.line}`, fontSize: 13, flex: 'none', flexWrap: 'wrap' }}>
      {steps.map((s, i) => {
        const on = i <= current;
        return (
          <span key={s} style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
            {i > 0 && <span aria-hidden="true" style={{ width: 32, height: 1, background: C.control }} />}
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: i === current ? 600 : 500, color: i === current ? C.ink : C.ink3 }} aria-current={i === current ? 'step' : undefined}>
              <span style={{ width: 22, height: 22, borderRadius: 11, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 600, background: on ? C.primary : C.line, color: on ? '#fff' : C.ink3 }}>
                {i < current ? <Check size={13} strokeWidth={3} /> : i + 1}
              </span>
              {s}
            </span>
          </span>
        );
      })}
    </div>
  );
}

export function ModalFoot({ note, noteIcon: NoteIcon = Info, mobile, children }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 24px', borderTop: `1px solid ${C.line}`, flex: 'none', flexWrap: 'wrap' }}>
      {note && !mobile && (
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: C.muted, flex: '1 1 200px' }}>
          <NoteIcon size={15} aria-hidden="true" style={{ flex: 'none' }} /> {note}
        </span>
      )}
      <div style={{ marginLeft: 'auto', display: 'flex', gap: 8, flexDirection: mobile ? 'column-reverse' : 'row', width: mobile ? '100%' : 'auto' }}>
        {children}
      </div>
    </div>
  );
}

export const FOOT_LOCK = Lock;

// Modal ichidagi yuborish xatosi. Bloklovchi (timeout/conflict) xatoda yuborish
// tugmasi o'chadi va "Ro'yxatni yangilash" chiqadi.
const SUBMIT_ERR = {
  server: ['Serverda xatolik yuz berdi', "Amal bajarilmadi. Qayta urinib ko'ring."],
  network: ["Serverga ulanib bo'lmadi", "Amal bajarilmadi. Internet aloqasini tekshirib, qayta urinib ko'ring."],
  timeout: ['Server javob bermadi', "Amal bajarilgan yoki bajarilmaganini aniqlab bo'lmadi. Qayta yuborishdan oldin ro'yxatni yangilang."],
  conflict: ["Buyurtma holati o'zgargan", "Bu buyurtma endi sizda tekshiruvda emas. Ro'yxatni yangilang."],
  auth: ['Sessiya muddati tugagan', 'Davom etish uchun tizimga qaytadan kiring.'],
};
export const isBlocking = (e) => ['timeout', 'conflict'].includes(errorKind(e));

export function SubmitError({ error, onRefreshList, override }) {
  if (!error) return null;
  const kind = errorKind(error);
  const [title, text] = override?.[kind] || SUBMIT_ERR[kind];
  const detail = kind === 'server' ? serverMsg(error) : null;
  return (
    <div role="alert" style={{ display: 'flex', gap: 10, padding: '12px 14px', background: C.danger.box, border: `1px solid ${C.danger.border}`, borderRadius: 8, color: C.danger.text, fontSize: 14 }}>
      <CircleAlert size={16} aria-hidden="true" style={{ flex: 'none', marginTop: 3 }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
        <b style={{ fontWeight: 600 }}>{title}</b>
        <span>{detail || text}</span>
        {isBlocking(error) && onRefreshList && (
          <button type="button" className="ck-btn ck-sec" onClick={onRefreshList} style={{ height: 36, padding: '0 12px', fontSize: 13, alignSelf: 'flex-start', marginTop: 4 }}>
            <RefreshCw size={14} aria-hidden="true" /> Ro'yxatni yangilash
          </button>
        )}
      </div>
    </div>
  );
}

// Jarima ogohlantirishi
export function PenaltyBox({ name }) {
  return (
    <div style={{ display: 'flex', gap: 10, padding: '12px 14px', background: C.warning.box, border: `1px solid ${C.warning.border}`, borderRadius: 8, color: C.warning.text, fontSize: 14 }}>
      <TriangleAlert size={16} aria-hidden="true" style={{ flex: 'none', marginTop: 3 }} />
      <span><b style={{ fontWeight: 600 }}>5 ball jarima</b><br /><b style={{ fontWeight: 600 }}>{name || 'Tanlangan xodim'}</b>ga darhol 5 ball jarima yoziladi, javob berish-bermasligidan qat'iy nazar.</span>
    </div>
  );
}

// ── Toast (yuqori markaz, bitta, 4 soniya) ───────────────────────────────
function ToastBody({ t, ok, text, action }) {
  return (
    <div role="status" aria-live="polite" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 14px', background: '#fff', border: `1px solid ${C.line}`, borderRadius: 8, boxShadow: SHADOW.toast, fontFamily: FONT, fontSize: 14, color: C.ink, maxWidth: 'calc(100vw - 32px)', opacity: t.visible ? 1 : 0, transition: 'opacity .2s' }}>
      {ok ? <CircleCheck size={18} color={C.success.dot} aria-hidden="true" style={{ flex: 'none' }} /> : <CircleAlert size={18} color={C.danger.dot} aria-hidden="true" style={{ flex: 'none' }} />}
      <span>{text}</span>
      {action && (
        <button type="button" onClick={() => { toast.dismiss(t.id); action.onClick(); }} style={{ height: 32, padding: '0 12px', border: 'none', borderRadius: 6, background: C.primary50, color: C.primaryHover, fontWeight: 600, fontSize: 13, cursor: 'pointer', flex: 'none' }}>
          {action.label}
        </button>
      )}
    </div>
  );
}
export const ckToast = {
  ok: (text, action) => toast.custom((t) => <ToastBody t={t} ok text={text} action={action} />, { id: 'ck-toast', position: 'top-center', duration: 4000 }),
  err: (text) => toast.custom((t) => <ToastBody t={t} text={text} />, { id: 'ck-toast', position: 'top-center', duration: 4000 }),
};

// ── Hooklar ──────────────────────────────────────────────────────────────
export function useNow(ms = 1000) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

export function useWidth() {
  const [w, setW] = useState(() => (typeof window === 'undefined' ? 1440 : window.innerWidth));
  useEffect(() => { const on = () => setW(window.innerWidth); window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, []);
  return w;
}

// Bitta ro'yxat so'rovi uchun sahifa holati
export function listState(q) {
  const stale = !!q.data && q.isError;
  const hardError = q.isError && !q.data;
  return { stale, hardError, ready: !q.isLoading && !hardError };
}

// Yuklangan fayl havolasi (nisbiy yo'l bo'lsa API bazasiga ulanadi)
export const fileUrl = (u) => (!u ? null : /^https?:\/\//i.test(u) ? u : `${FILE_BASE_URL}${u.startsWith('/') ? '' : '/'}${u}`);
