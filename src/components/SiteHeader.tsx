import { getCurrentUser } from "@/lib/auth";
import { getRepo } from "@/lib/data";
import { isStaff } from "@/lib/roles";
import { HeaderNav } from "./HeaderNav";
import { Wordmark } from "./Wordmark";

export async function SiteHeader() {
  const user = await getCurrentUser();
  let unread = 0;
  if (user) {
    try {
      unread = await getRepo().unreadCount(user);
    } catch {
      unread = 0;
    }
  }
  return (
    <header className="site-header">
      <HeaderNav
        logo={<Wordmark />}
        user={user ? { name: user.full_name, email: user.email, role: user.role, staff: isStaff(user.role) } : null}
        unread={unread}
      />
    </header>
  );
}
