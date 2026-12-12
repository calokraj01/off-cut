"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Bell,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Search,
  Settings,
  User,
  Warehouse,
  X,
  Info,
  Recycle,
} from "lucide-react";
import { signOutAction } from "@/app/actions/auth";
import { initials } from "@/lib/format";
import { ROLE_LABEL } from "@/lib/roles";
import type { Role } from "@/lib/types";

type HeaderUser = { name: string; email: string; role: Role; staff: boolean } | null;

const PUBLIC_LINKS = [
  { href: "/explore", label: "Explore" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/about", label: "About" },
];

export function HeaderNav({ logo, user, unread }: { logo: ReactNode; user: HeaderUser; unread: number }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  // Close menus on navigation (state adjusted during render, not in an effect)
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
    setMenu(false);
  }

  useEffect(() => {
    if (!menu) return;
    const onDoc = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(false);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  const links = user
    ? [
        { href: "/dashboard", label: "Dashboard" },
        { href: "/explore", label: "Explore" },
        { href: "/activity", label: "My Activity" },
        ...(user.staff ? [{ href: "/station", label: "Station" }] : []),
      ]
    : PUBLIC_LINKS;

  const isCurrent = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));

  return (
    <>
      <div className="container site-header__inner">
        {logo}
        <nav className="nav" aria-label="Main">
          {links.map((l) => (
            <Link key={l.href} href={l.href} aria-current={isCurrent(l.href) ? "page" : undefined}>
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          {user ? (
            <>
              <Link href="/list" className="btn btn--accent desktop-only">
                <Plus aria-hidden="true" /> List Material
              </Link>
              <Link href="/notifications" className="icon-btn" aria-label={`Notifications${unread ? `, ${unread} unread` : ""}`}>
                <Bell aria-hidden="true" />
                {unread > 0 && <span className="dot">{unread > 9 ? "9+" : unread}</span>}
              </Link>
              <div className="menu desktop-only" ref={menuRef}>
                <button
                  type="button"
                  className="icon-btn"
                  style={{ width: "auto", padding: "0 4px" }}
                  aria-haspopup="menu"
                  aria-expanded={menu}
                  aria-label="Account menu"
                  onClick={() => setMenu((v) => !v)}
                >
                  <span className="avatar">{initials(user.name)}</span>
                </button>
                {menu && (
                  <div className="menu__panel" role="menu">
                    <div className="menu__who">
                      <strong style={{ display: "block" }}>{user.name}</strong>
                      <span className="small muted">{user.email}</span>
                      <div style={{ marginTop: 6 }}>
                        <span className="badge badge--neutral badge--plain">{ROLE_LABEL[user.role]}</span>
                      </div>
                    </div>
                    <Link role="menuitem" href="/dashboard">
                      <LayoutDashboard aria-hidden="true" /> Dashboard
                    </Link>
                    <Link role="menuitem" href="/activity">
                      <ClipboardList aria-hidden="true" /> My Activity
                    </Link>
                    <Link role="menuitem" href="/profile">
                      <User aria-hidden="true" /> Profile
                    </Link>
                    {user.staff && (
                      <Link role="menuitem" href="/station">
                        <Warehouse aria-hidden="true" /> Station dashboard
                      </Link>
                    )}
                    <div className="menu__sep" />
                    <form action={signOutAction}>
                      <button role="menuitem" type="submit">
                        <LogOut aria-hidden="true" /> Sign out
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <Link href="/sign-in" className="btn btn--quiet desktop-only">
                Sign In
              </Link>
              <Link href="/join" className="btn desktop-only">
                Join OFF-CUT
              </Link>
            </>
          )}
          <button
            type="button"
            className="icon-btn mobile-only"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
          </button>
        </div>
      </div>
      {open && (
        <nav id="mobile-nav" className="container mobile-nav mobile-only" aria-label="Mobile">
          {user ? (
            <>
              <Link href="/dashboard">
                <LayoutDashboard aria-hidden="true" /> Dashboard
              </Link>
              <Link href="/explore">
                <Search aria-hidden="true" /> Explore Materials
              </Link>
              <Link href="/list">
                <Plus aria-hidden="true" /> List Material
              </Link>
              <Link href="/activity">
                <ClipboardList aria-hidden="true" /> My Activity
              </Link>
              <Link href="/notifications">
                <Bell aria-hidden="true" /> Notifications {unread > 0 && `(${unread})`}
              </Link>
              <Link href="/profile">
                <Settings aria-hidden="true" /> Profile
              </Link>
              {user.staff && (
                <Link href="/station">
                  <Warehouse aria-hidden="true" /> Station dashboard
                </Link>
              )}
              <form action={signOutAction}>
                <button type="submit">
                  <LogOut aria-hidden="true" /> Sign out
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/explore">
                <Search aria-hidden="true" /> Explore Materials
              </Link>
              <Link href="/how-it-works">
                <Recycle aria-hidden="true" /> How It Works
              </Link>
              <Link href="/about">
                <Info aria-hidden="true" /> About
              </Link>
              <Link href="/sign-in">
                <User aria-hidden="true" /> Sign In
              </Link>
              <div style={{ paddingTop: 16 }}>
                <Link href="/join" className="btn btn--block">
                  Join OFF-CUT
                </Link>
              </div>
            </>
          )}
        </nav>
      )}
    </>
  );
}
