'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface MenuAction {
  label: string;
  href?: string;
  onSelect?: () => void;
  disabled?: boolean;
}

export function ActionMenu({ label, items }: { label: string; items: MenuAction[] }) {
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const anchor = useRef<{ top: number; left: number } | null>(null);
  const id = useId();
  useEffect(() => {
    if (!position) return;
    menu.current?.querySelector<HTMLElement>('[role="menuitem"]:not(:disabled)')?.focus();
    const dismiss = (event: PointerEvent) => {
      if (!menu.current?.contains(event.target as Node) && !trigger.current?.contains(event.target as Node)) setPosition(null);
    };
    const close = () => setPosition(null);
    const onScroll = (event: Event) => {
      if (menu.current?.contains(event.target as Node)) return;
      const bounds = trigger.current?.getBoundingClientRect();
      if (!bounds || !anchor.current || Math.abs(bounds.top - anchor.current.top) > 1 || Math.abs(bounds.left - anchor.current.left) > 1) close();
    };
    document.addEventListener('pointerdown', dismiss);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', onScroll, true);
    return () => { document.removeEventListener('pointerdown', dismiss); window.removeEventListener('resize', close); window.removeEventListener('scroll', onScroll, true); };
  }, [position]);
  function toggle() {
    if (position) { setPosition(null); return; }
    const bounds = trigger.current?.getBoundingClientRect();
    if (!bounds) return;
    anchor.current = { top: bounds.top, left: bounds.left };
    const height = Math.min(items.length * 42 + 12, window.innerHeight - 24);
    setPosition({ top: Math.max(12, bounds.bottom + height + 8 > window.innerHeight ? bounds.top - height - 6 : bounds.bottom + 6), left: Math.max(12, Math.min(bounds.right - 216, window.innerWidth - 228)) });
  }
  return <>
    <button ref={trigger} className="action-menu-trigger" type="button" aria-label={label} aria-haspopup="menu" aria-expanded={!!position} aria-controls={position ? id : undefined} onClick={toggle}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.75" /><circle cx="12" cy="12" r="1.75" /><circle cx="19" cy="12" r="1.75" /></svg><span>More</span>
    </button>
    {position ? createPortal(<div ref={menu} id={id} className="action-menu-popup" role="menu" aria-label={label} style={position} onKeyDown={(event) => {
      if (event.key === 'Escape') { event.preventDefault(); setPosition(null); trigger.current?.focus(); }
      if (event.key === 'Tab') setPosition(null);
      if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        const options = [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') || [])];
        if (!options.length) return;
        const current = options.indexOf(document.activeElement as HTMLElement);
        const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 : (current + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length;
        options[next]?.focus();
      }
    }}>{items.map((item) => item.href && !item.disabled ? <Link role="menuitem" key={item.label} href={item.href} onClick={() => setPosition(null)}>{item.label}</Link> : <button role="menuitem" type="button" key={item.label} disabled={item.disabled} onClick={() => { setPosition(null); trigger.current?.focus(); item.onSelect?.(); }}>{item.label}</button>)}</div>, document.body) : null}
  </>;
}
