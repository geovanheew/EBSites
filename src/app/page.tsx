import { getSession } from "@/lib/auth";
import { getTodayISO } from "@/lib/dates";
import { PublicRosterClient } from "@/components/PublicRosterClient";

export default async function HomePage() {
  const session = await getSession();
  const today = getTodayISO();

  return (
    <PublicRosterClient
      initialDate={today}
      isLoggedIn={Boolean(session)}
      userName={session?.name}
    />
  );
}
