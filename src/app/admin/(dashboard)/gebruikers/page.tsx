import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/auth";
import { formatDateShortNL } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Gebruikers – Sombrilla Beheer" };

const PAGE_SIZE = 100;

const demoMode =
  !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY.includes("placeholder");

function formatTimestamp(ms: number | null): string {
  if (!ms) return "Nooit";
  // Calendar date in Suriname, not in the server's UTC.
  const iso = new Date(ms).toLocaleDateString("en-CA", { timeZone: "America/Paramaribo" });
  return formatDateShortNL(iso);
}

async function getUsers() {
  if (demoMode) return { users: [], total: 0 };
  const { clerkClient } = await import("@clerk/nextjs/server");
  const client = await clerkClient();
  const { data, totalCount } = await client.users.getUserList({
    limit: PAGE_SIZE,
    orderBy: "-created_at",
  });
  return {
    total: totalCount,
    users: data.map((u) => ({
      id: u.id,
      name: [u.firstName, u.lastName].filter(Boolean).join(" "),
      email: u.primaryEmailAddress?.emailAddress ?? u.username ?? u.id,
      isAdmin: (u.publicMetadata as { role?: string }).role === "admin",
      createdAt: u.createdAt,
      lastSignInAt: u.lastSignInAt,
    })),
  };
}

export default async function UsersPage() {
  if (!(await getAdmin())) redirect("/admin/login");

  const { users, total } = await getUsers();

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-navy">Gebruikers</h1>
        <p className="text-sm text-muted-foreground">
          Accounts die kunnen inloggen. Alleen admins komen in het dashboard.
        </p>
      </div>

      {users.length === 0 ? (
        <p className="rounded-xl border bg-white px-5 py-10 text-center text-sm text-muted-foreground">
          {demoMode ? "Niet beschikbaar in demo modus." : "Geen gebruikers gevonden."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b text-xs text-muted-foreground">
              <tr>
                <th className="px-5 py-3 font-medium">Gebruiker</th>
                <th className="px-5 py-3 font-medium">Rol</th>
                <th className="px-5 py-3 font-medium">Aangemaakt</th>
                <th className="px-5 py-3 font-medium">Laatst ingelogd</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-5 py-3">
                    {u.name && <p className="font-semibold text-navy">{u.name}</p>}
                    <p className={u.name ? "text-xs text-muted-foreground" : "text-navy"}>{u.email}</p>
                  </td>
                  <td className="px-5 py-3">
                    <span
                      className={
                        "rounded-full px-2 py-0.5 text-xs font-medium " +
                        (u.isAdmin ? "bg-navy text-white" : "bg-muted text-muted-foreground")
                      }
                    >
                      {u.isAdmin ? "Admin" : "Geen rol"}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-muted-foreground">
                    {formatTimestamp(u.createdAt)}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-muted-foreground">
                    {formatTimestamp(u.lastSignInAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {total > users.length && (
        <p className="text-xs text-muted-foreground">
          De nieuwste {users.length} van {total} gebruikers. De volledige lijst staat in Clerk.
        </p>
      )}
    </div>
  );
}
