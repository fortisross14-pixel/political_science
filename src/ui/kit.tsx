// Shared pieces for every page: tabs with icons (remembered per page), a page header with art,
// and a fold for explanations so pages lead with what matters.
import { useState, type ReactNode } from 'react';
import { Bus, Construction, Factory, Folder, GraduationCap, HandHeart, HeartPulse, House, Info, Leaf, Receipt, Scale, ShieldCheck, Trees, type LucideIcon } from 'lucide-react';
import { Skyline } from './art';

export interface TabDef<T extends string> {
  id: T;
  name: string;
  icon?: LucideIcon;
  count?: number;
  /** A dot instead of a number: something waits there. */
  alert?: boolean;
  hidden?: boolean;
}

/** Which tab each page was on, so coming back to a page lands where you left it. */
const remembered = new Map<string, string>();
export function selectPageTab(page: string, section: string) { remembered.set(page, section); }

export function usePageTab<T extends string>(page: string, first: T): [T, (t: T) => void] {
  const [t, setT] = useState<T>(() => (remembered.get(page) as T | undefined) ?? first);
  return [t, (x: T) => { remembered.set(page, x); setT(x); }];
}

export function PageTabs<T extends string>({ label, tabs, value, onChange }: { label: string; tabs: TabDef<T>[]; value: T; onChange: (t: T) => void }) {
  const shown = tabs.filter((t) => !t.hidden);
  return (
    <nav className="page-tabs" role="tablist" aria-label={label}>
      {shown.map((t) => {
        const Icon = t.icon;
        return (
          <button key={t.id} role="tab" aria-selected={value === t.id} className={value === t.id ? 'on' : ''} onClick={() => onChange(t.id)}>
            {Icon && <Icon size={16} strokeWidth={2.2} aria-hidden="true" />}
            {t.name}
            {t.count ? <span className="count">{t.count}</span> : t.alert ? <span className="tab-dot" aria-label="needs you" /> : null}
          </button>
        );
      })}
    </nav>
  );
}

/** The body of a tab: re-keyed on change, so it slides in. */
export function TabBody({ id, children }: { id: string; children: ReactNode }) {
  return <div key={id} className="tab-body">{children}</div>;
}

/** A page's header: an icon, a title, one line, and the skyline of the place behind it. */
export function PageHead({ icon: Icon, title, line, placeId, day, children }: { icon: LucideIcon; title: string; line?: ReactNode; placeId: string; day: number; children?: ReactNode }) {
  return (
    <header className="page-head">
      <Skyline placeId={placeId} day={day} />
      <div className="page-head-text">
        <span className="page-icon"><Icon size={22} strokeWidth={2.2} aria-hidden="true" /></span>
        <div>
          <h1>{title}</h1>
          {line && <p>{line}</p>}
        </div>
      </div>
      {children && <div className="page-head-side">{children}</div>}
    </header>
  );
}

/** Explanations folded behind an (i): the page leads with numbers and choices. */
export function Hint({ children, label = 'How this works' }: { children: ReactNode; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`hint ${open ? 'open' : ''}`}>
      <button className="hint-btn" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Info size={14} strokeWidth={2.4} aria-hidden="true" /> {label}
      </button>
      {open && <div className="hint-body">{children}</div>}
    </div>
  );
}

const AREA_ICONS: Record<string, LucideIcon> = {
  taxes: Receipt, safety: ShieldCheck, health: HeartPulse, social: HandHeart, housing: House,
  education: GraduationCap, parks: Trees, streets: Construction, transit: Bus, economy: Factory,
  environment: Leaf, civic: Scale,
};
/** The icon for a policy area (any level), by id or id prefix. */
export function areaIcon(id: string): LucideIcon {
  const key = Object.keys(AREA_ICONS).find((k) => id === k || id.startsWith(k));
  return key ? AREA_ICONS[key]! : Folder;
}
