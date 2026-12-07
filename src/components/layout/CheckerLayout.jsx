import { useEffect, useRef, useState } from 'react';
import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ClipboardCheck, PackageCheck, History, RotateCcw, MessageSquareWarning, PanelLeftClose, PanelLeftOpen,
  Menu, X, ChevronRight, ChevronDown, LogOut,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { checkerAPI } from '../../api';
import { C, SHADOW } from '../../pages/checker/ui/tokens';
import { CK_CSS, initials, useWidth } from '../../pages/checker/ui/kit';

// ─────────────────────────────────────────────────────────────────────────
// Checker paneli qobig'i ("Checker Panel" dizayni): chap sidebar (264/72),
// planshetda 72px rail + overlay, mobilda drawer; 64px header (breadcrumb +
// profil menyusi). Ranglar faqat shu panel tokenlaridan olinadi.
// ─────────────────────────────────────────────────────────────────────────

const W_FULL = 264;
const W_RAIL = 72;

const PAGES = {
  available: { to: '/checker', end: true, title: 'Mavjud buyurtmalar', group: 'Ish jarayoni', icon: ClipboardCheck, tone: 'neutral' },
  mine: { to: '/checker/mine', title: 'Mening buyurtmalarim', group: 'Ish jarayoni', icon: PackageCheck, tone: 'neutral' },
  history: { to: '/checker/history', title: 'Tarix', group: 'Ish jarayoni', icon: History, tone: 'neutral' },
  returned: { to: '/checker/returned', title: 'Qaytganlar', heading: 'Qaytgan buyurtmalar', group: "E'tibor talab", icon: RotateCcw, tone: 'warning' },
  etirozlar: { to: '/checker/etirozlar', title: "E'tirozlar", group: "E'tibor talab", icon: MessageSquareWarning, tone: 'danger' },
};
const GROUPS = [["ISH JARAYONI", ['available', 'mine', 'history']], ["E'TIBOR TALAB", ['returned', 'etirozlar']]];
const TONES = { neutral: ['#EEF1F5', '#475569'], warning: [C.warning.bg, C.warning.text], danger: [C.danger.bg, C.danger.text] };
const RAIL = { neutral: '#475569', warning: C.warning.dot, danger: C.danger.dot };

function routeKey(pathname) {
  if (pathname.startsWith('/checker/print')) return 'print';
  const seg = pathname.replace(/^\/checker\/?/, '').split('/')[0];
  return seg && PAGES[seg] ? seg : 'available';
}

const COLLAPSE_KEY = 'ck-sidebar-collapsed';

export default function CheckerLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const vw = useWidth();
  const mode = vw < 768 ? 'mobile' : vw < 1280 ? 'tablet' : 'desktop';
  const isMobile = mode === 'mobile';
  const isTablet = mode === 'tablet';
  const isDesktop = mode === 'desktop';

  const [collapsedDesk, setCollapsedDesk] = useState(() => { try { return localStorage.getItem(COLLAPSE_KEY) === '1'; } catch { return false; } });
  const [drawer, setDrawer] = useState(false);
  const [expandedTab, setExpandedTab] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);
  const menuBtnRef = useRef(null);
  const drawerCloseRef = useRef(null);
  // Mobil drawer: ochilganda fokus ichiga, qo'lda yopilganda menyu tugmasiga qaytadi
  const closeDrawer = () => { setDrawer(false); setExpandedTab(false); requestAnimationFrame(() => menuBtnRef.current?.focus()); };

  const collapsed = isDesktop ? collapsedDesk : isTablet ? !expandedTab : false;
  const sbW = collapsed ? W_RAIL : W_FULL;
  const offset = isMobile ? 0 : isTablet ? W_RAIL : sbW;
  const padX = isMobile ? 16 : 32;
  const contentW = vw - offset - padX * 2;

  useEffect(() => { document.title = 'Pharmacy ERP — Checker'; }, []);
  useEffect(() => { if (isMobile && drawer) requestAnimationFrame(() => drawerCloseRef.current?.focus()); }, [isMobile, drawer]);
  useEffect(() => { setDrawer(false); setExpandedTab(false); setProfileOpen(false); }, [pathname]);
  useEffect(() => { try { localStorage.setItem(COLLAPSE_KEY, collapsedDesk ? '1' : '0'); } catch { /* ignore */ } }, [collapsedDesk]);

  useEffect(() => {
    const onDown = (e) => { if (profileRef.current && !profileRef.current.contains(e.target)) setProfileOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') { setProfileOpen(false); setDrawer((d) => { if (d) requestAnimationFrame(() => menuBtnRef.current?.focus()); return false; }); setExpandedTab(false); } };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, []);

  // Nav hisoblagichlari — sahifalar bilan bir xil query kalitlari (kesh umumiy)
  const pick = (r) => r?.data?.data || [];
  const qAvail = useQuery({ queryKey: ['checker-available'], queryFn: checkerAPI.getAvailable, refetchInterval: 10000 });
  const qMine = useQuery({ queryKey: ['checker-mine'], queryFn: checkerAPI.getMine, refetchInterval: 15000 });
  const qRet = useQuery({ queryKey: ['checker-returned'], queryFn: checkerAPI.getReturned, refetchInterval: 15000 });
  const qEt = useQuery({ queryKey: ['checker-etirozli'], queryFn: checkerAPI.getEtirozli, refetchInterval: 20000 });

  const pendingEtiroz = pick(qEt.data).reduce((s, o) => s + (o.etirozlar || []).filter((e) => !e.responseComment && e.status !== 'ACCEPTED').length, 0);
  const counts = {
    available: pick(qAvail.data).length,
    mine: pick(qMine.data).length,
    history: 0,
    returned: pick(qRet.data).length,
    etirozlar: pendingEtiroz,
  };

  const key = routeKey(pathname);
  const page = key === 'print' ? { title: 'Stiker chop etish', group: 'Ish jarayoni' } : PAGES[key];
  const fullName = user?.fullName || 'Checker';

  const toggleHeader = () => { if (isMobile) setDrawer((v) => !v); else setExpandedTab((v) => !v); };
  const showOverlay = (isMobile && drawer) || (isTablet && expandedTab);

  return (
    <div id="ck-app" className="ck-shell" style={{ minHeight: '100vh', background: C.canvas }}>
      <style>{CK_CSS}</style>

      {showOverlay && <div aria-hidden="true" onClick={closeDrawer} style={{ position: 'fixed', inset: 0, background: 'rgba(23,35,52,0.40)', zIndex: 40 }} />}

      <aside
        className="ck-noprint"
        aria-hidden={isMobile && !drawer ? true : undefined}
        inert={isMobile && !drawer ? true : undefined}
        style={{
          position: 'fixed', top: 0, left: 0, bottom: 0, zIndex: 50, background: '#fff', borderRight: `1px solid ${C.line}`,
          display: 'flex', flexDirection: 'column', overflow: 'hidden', transition: 'width 160ms ease, transform 180ms ease',
          width: sbW, transform: isMobile && !drawer ? 'translateX(-100%)' : 'none',
        }}
      >
        <div style={{ height: 64, flex: 'none', display: 'flex', alignItems: 'center', gap: 12, borderBottom: `1px solid ${C.line}`, padding: collapsed ? 0 : '0 16px 0 20px', justifyContent: collapsed ? 'center' : 'flex-start' }}>
          <div aria-hidden="true" style={{ width: 32, height: 32, flex: 'none', borderRadius: 8, background: C.primary, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <ClipboardCheck size={18} strokeWidth={2} />
          </div>
          {!collapsed && (
            <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1, lineHeight: 1.3 }}>
              <span style={{ fontWeight: 600, fontSize: 15, whiteSpace: 'nowrap' }}>Pharmacy ERP</span>
              <span style={{ fontSize: 12, color: C.muted, whiteSpace: 'nowrap' }}>Verification Workspace</span>
            </div>
          )}
          {isMobile && <button ref={drawerCloseRef} type="button" className="ck-ib" aria-label="Menyuni yopish" onClick={closeDrawer}><X size={20} /></button>}
        </div>

        <nav aria-label="Checker navigatsiyasi" style={{ flex: 1, overflowY: 'auto', overflowX: 'hidden', display: 'flex', flexDirection: 'column', gap: 20, padding: '16px 12px' }}>
          {GROUPS.map(([label, keys]) => (
            <div key={label} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {collapsed
                ? <div aria-hidden="true" style={{ height: 1, background: C.line, margin: '0 12px 8px' }} />
                : <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.06em', color: C.muted, padding: '0 12px 4px', whiteSpace: 'nowrap' }}>{label}</div>}
              {keys.map((k) => {
                const p = PAGES[k];
                const n = counts[k];
                const [tbg, tfg] = TONES[p.tone];
                const Icon = p.icon;
                return (
                  <NavLink key={k} to={p.to} end={p.end} title={p.title} className="ck-nav" style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 12, height: 40, borderRadius: 8, textDecoration: 'none', fontSize: 14, padding: collapsed ? 0 : '0 12px', justifyContent: collapsed ? 'center' : 'flex-start' }}>
                    {({ isActive }) => (
                      <>
                        <span style={{ display: 'flex', color: isActive ? C.primary : C.muted }}><Icon size={20} strokeWidth={1.75} aria-hidden="true" /></span>
                        {!collapsed && <span style={{ flex: 1, whiteSpace: 'nowrap' }}>{p.title}</span>}
                        {!collapsed && n > 0 && (
                          <span className="tnum" aria-label={`${n} ta`} style={{ minWidth: 24, height: 20, padding: '0 8px', borderRadius: 10, fontSize: 12, fontWeight: 600, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', background: isActive ? C.primary : tbg, color: isActive ? '#fff' : tfg }}>{n > 99 ? '99+' : n}</span>
                        )}
                        {collapsed && n > 0 && (
                          <span className="tnum" aria-label={`${n} ta`} style={{ position: 'absolute', top: 1, left: 'calc(50% + 5px)', minWidth: 12, height: 14, padding: '0 3px', borderRadius: 8, fontSize: 10, lineHeight: 1, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', border: '2px solid #fff', boxSizing: 'content-box', background: RAIL[p.tone], color: '#fff' }}>{n > 99 ? '99+' : n}</span>
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        {isDesktop && (
          <div style={{ borderTop: `1px solid ${C.line}`, padding: 12 }}>
            <button
              type="button"
              className="ck-navbtn"
              onClick={() => setCollapsedDesk((v) => !v)}
              aria-label={collapsed ? 'Menyuni yoyish' : "Menyuni yig'ish"}
              title={collapsed ? 'Menyuni yoyish' : "Menyuni yig'ish"}
              style={{ width: '100%', height: 40, display: 'flex', alignItems: 'center', gap: 12, border: 'none', background: 'transparent', borderRadius: 8, color: C.muted, fontSize: 13, fontWeight: 500, cursor: 'pointer', padding: collapsed ? 0 : '0 12px', justifyContent: collapsed ? 'center' : 'flex-start' }}
            >
              {collapsed ? <PanelLeftOpen size={20} aria-hidden="true" /> : <PanelLeftClose size={20} aria-hidden="true" />}
              {!collapsed && <span style={{ whiteSpace: 'nowrap' }}>Menyuni yig'ish</span>}
            </button>
          </div>
        )}
      </aside>

      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', transition: 'padding-left 160ms ease', paddingLeft: offset }}>
        <header className="ck-noprint" style={{ height: 64, flex: 'none', background: '#fff', borderBottom: `1px solid ${C.line}`, display: 'flex', alignItems: 'center', gap: 12, position: 'sticky', top: 0, zIndex: 30, padding: `0 ${padX}px` }}>
          {!isDesktop && (
            <button ref={menuBtnRef} type="button" className="ck-ib bordered" aria-label="Menyu" aria-expanded={isMobile ? drawer : expandedTab} onClick={toggleHeader} style={{ borderColor: C.line, color: C.ink }}>
              <Menu size={20} />
            </button>
          )}
          <nav aria-label="Breadcrumb" style={{ flex: 1, minWidth: 0 }}>
            <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: C.muted, whiteSpace: 'nowrap', overflow: 'hidden' }}>
              {!isMobile && (
                <>
                  <li>Checker</li>
                  <li aria-hidden="true" style={{ display: 'flex', color: C.disabled }}><ChevronRight size={14} /></li>
                  <li>{page.group}</li>
                  <li aria-hidden="true" style={{ display: 'flex', color: C.disabled }}><ChevronRight size={14} /></li>
                </>
              )}
              <li aria-current="page" style={{ color: C.ink, fontWeight: 600, fontSize: 14, overflow: 'hidden', textOverflow: 'ellipsis' }}>{page.heading || page.title}</li>
            </ol>
          </nav>
          <div ref={profileRef} style={{ position: 'relative', flex: 'none' }}>
            <button
              type="button"
              className="ck-navbtn"
              aria-haspopup="menu"
              aria-expanded={profileOpen}
              onClick={() => setProfileOpen((v) => !v)}
              style={{ display: 'flex', alignItems: 'center', gap: 10, height: 44, padding: '0 8px 0 4px', border: 'none', background: 'transparent', borderRadius: 8, cursor: 'pointer', color: C.ink }}
            >
              <span style={{ width: 36, height: 36, borderRadius: 18, background: '#E8EEF6', color: C.primaryHover, fontWeight: 600, fontSize: 13, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{initials(fullName)}</span>
              {!isMobile && (
                <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', lineHeight: 1.3 }}>
                  <span style={{ fontSize: 14, fontWeight: 500 }}>{fullName}</span>
                  <span style={{ fontSize: 12, color: C.muted }}>Checker</span>
                </span>
              )}
              <ChevronDown size={16} aria-hidden="true" style={{ color: C.muted }} />
            </button>
            {profileOpen && (
              <div role="menu" style={{ position: 'absolute', right: 0, top: 'calc(100% + 8px)', width: 248, background: '#fff', border: `1px solid ${C.line}`, borderRadius: 10, boxShadow: SHADOW.pop, overflow: 'hidden', zIndex: 60 }}>
                <div style={{ padding: 16, borderBottom: `1px solid ${C.line}`, display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>{fullName}</span>
                  {user?.phone && <span className="tnum" style={{ fontSize: 13, color: C.muted }}>{user.phone}</span>}
                </div>
                <button
                  type="button"
                  role="menuitem"
                  className="ck-logout"
                  onClick={() => { logout(); navigate('/login'); }}
                  style={{ width: '100%', height: 44, display: 'flex', alignItems: 'center', gap: 10, padding: '0 16px', border: 'none', background: '#fff', color: C.danger.dot, fontSize: 14, fontWeight: 500, cursor: 'pointer', textAlign: 'left' }}
                >
                  <LogOut size={16} aria-hidden="true" /> Chiqish
                </button>
              </div>
            )}
          </div>
        </header>

        <main style={{ flex: 1, width: '100%', display: 'flex', flexDirection: 'column', gap: 20, padding: isMobile ? '20px 16px 32px' : '28px 32px 40px' }}>
          <Outlet context={{ vw, contentW, isMobile, isTablet, isDesktop }} />
        </main>
      </div>
    </div>
  );
}
