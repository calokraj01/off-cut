import Link from "next/link";

export function Wordmark({ href = "/", className = "" }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={`wordmark ${className}`} aria-label="OFF-CUT home">
      <span aria-hidden="true">OFF</span>
      <span className="wordmark__cut" aria-hidden="true" />
      <span aria-hidden="true">CUT</span>
    </Link>
  );
}
