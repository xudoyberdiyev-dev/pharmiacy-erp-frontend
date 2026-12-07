// ─────────────────────────────────────────────────────────────────────────
// Checker paneli — dizayn tokenlari ("Checker UI Kit" bo'yicha).
// Faqat Checker paneli ichida ishlatiladi; boshqa rollarga va global
// Tailwind konfiguratsiyasiga ta'sir qilmaydi.
// ─────────────────────────────────────────────────────────────────────────

export const FONT = "ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif";
export const MONO = 'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace';

export const C = {
  primary: '#315E91',
  primaryHover: '#254D79',
  primary50: '#EDF2F8',
  canvas: '#F5F7FA',
  surface: '#FFFFFF',
  line: '#E5EAF0',
  lineInner: '#EEF2F6',
  control: '#D6DEE8',
  controlHover: '#C3CEDB',
  ink: '#172334',
  ink2: '#334155',
  ink3: '#475569',
  muted: '#64748B',
  disabled: '#94A3B8',
  headBg: '#F8FAFC',
  footBg: '#FAFBFD',
  ghostHover: '#F1F4F8',
  track: '#EEF1F5',
  skel1: '#E3E9F0',
  skel2: '#EDF1F5',
  skel3: '#F2F5F8',

  info: { bg: '#EAF0F7', text: '#254D79', dot: '#315E91', box: '#F3F7FB', border: '#D5E0EC' },
  warning: { bg: '#FDF3E1', text: '#8A5A0B', dot: '#D99019', box: '#FFFBF3', border: '#F1D9A8', btnBorder: '#EBC98A' },
  danger: { bg: '#FDECEC', text: '#B42318', dot: '#DC4545', box: '#FDF2F2', border: '#F3C2C2', btn: '#C93A3A', btnHover: '#B02F2F' },
  success: { bg: '#E8F5EE', text: '#17663F', dot: '#16A36A' },
  neutral: { bg: '#EEF1F5', text: '#475569' },
};

export const SHADOW = {
  pop: '0 8px 24px rgba(23,35,52,0.10)',
  toast: '0 8px 24px rgba(23,35,52,0.12)',
  modal: '0 12px 32px rgba(23,35,52,0.16)',
  seg: '0 1px 2px rgba(23,35,52,0.08)',
};

// Holat chiplari (rang + nuqta + yorliq)
export const CHIP = {
  info: [C.info.bg, C.info.text, C.info.dot],
  warning: [C.warning.bg, C.warning.text, C.warning.dot],
  danger: [C.danger.bg, C.danger.text, C.danger.dot],
  dangerSolid: [C.danger.dot, '#FFFFFF', '#FFFFFF'],
  success: [C.success.bg, C.success.text, C.success.dot],
  neutral: [C.neutral.bg, C.neutral.text, null],
};
