import { C } from './ui/tokens';

// "Mening buyurtmalarim" holatlari va taymer hisobi (dizayn: approachMinutes = 10)
export const APPROACH_MIN = 10;

export function mineState(o, now) {
  if (o.returnedToCheckingAt) return 'returned';
  if (!o.checkingDeadline) return 'normal';
  const rem = new Date(o.checkingDeadline).getTime() - now;
  if (rem < 0) return 'overdue';
  return rem <= APPROACH_MIN * 60000 ? 'approaching' : 'normal';
}

// [yorliq, chip tonusi]
export const ST_CHIP = {
  normal: ['Tekshirilmoqda', 'info'],
  approaching: ['Muddat yaqinlashmoqda', 'warning'],
  overdue: ['Kechikkan', 'danger'],
  returned: ['Hujjatchi qaytargan', 'warning'],
};

const TM = {
  normal: { label: 'Qolgan vaqt', lc: C.muted, color: C.ink, border: C.line, bg: '#fff', track: C.lineInner, bar: C.primary },
  approaching: { label: 'Muddat yaqinlashmoqda', lc: C.warning.text, color: C.warning.text, border: C.warning.border, bg: C.warning.box, track: '#F6E8CC', bar: C.warning.dot },
  overdue: { label: 'Kechikdi', lc: C.danger.text, color: C.danger.text, border: C.danger.border, bg: '#FFF7F7', track: C.danger.dot, bar: C.danger.dot },
};

const pad2 = (n) => String(n).padStart(2, '0');
export const fClock = (ms) => {
  const s = Math.floor(Math.abs(ms) / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h > 0 ? `${h}:${pad2(m)}` : pad2(m)}:${pad2(s % 60)}`;
};

export function timerOf(o, now) {
  const stt = mineState(o, now);
  const t = TM[stt] || TM.normal;
  const rem = o.checkingDeadline ? new Date(o.checkingDeadline).getTime() - now : 0;
  const dur = (o.checkingDuration || 0) * 60000;
  const pct = stt === 'overdue' ? 100 : dur ? Math.max(0, Math.min(100, (rem / dur) * 100)) : 0;
  return {
    t, stt, pct,
    text: `${rem < 0 ? '+' : ''}${fClock(rem)}`,
    aria: rem < 0 ? `Kechikish ${fClock(rem)}` : `Qolgan vaqt ${fClock(rem)}`,
  };
}
