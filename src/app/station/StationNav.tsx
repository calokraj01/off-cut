"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Boxes, ChartColumn, ClipboardList, History, LayoutDashboard, MapPin, ScanLine, Settings, Tag, Users } from "lucide-react";

const STATION = [
  { href: "/station", label: "Overview", I: LayoutDashboard },
  { href: "/station/verify", label: "Verify pickup", I: ScanLine },
  { href: "/station/reservations", label: "Reservations", I: ClipboardList },
  { href: "/station/inventory", label: "Inventory", I: Boxes },
  { href: "/station/materials", label: "Listings & review", I: Tag },
  { href: "/station/locations", label: "Station locations", I: MapPin },
  { href: "/station/activity", label: "Activity log", I: History },
];
const PLATFORM = [
  { href: "/station/users", label: "Users & roles", I: Users },
  { href: "/station/reports", label: "Reports", I: ChartColumn },
  { href: "/station/settings", label: "Settings", I: Settings },
];

export function StationNav({ superAdmin }: { superAdmin: boolean }) {
  const path = usePathname();
  const item = ({ href, label, I }: (typeof STATION)[number]) => (
    <Link key={href} href={href} aria-current={(href === "/station" ? path === href : path.startsWith(href)) ? "page" : undefined}>
      <I aria-hidden="true" /> {label}
    </Link>
  );
  return (
    <nav className="admin-nav" aria-label="Station">
      <span className="admin-nav__group">Station</span>
      {STATION.map(item)}
      {superAdmin && (
        <>
          <span className="admin-nav__group">Platform</span>
          {PLATFORM.map(item)}
        </>
      )}
    </nav>
  );
}
