import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { SidebarNav } from "@/components/SidebarNav";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen flex bg-slate-50">
      <SidebarNav user={user} />
      <main className="flex-1 min-w-0 p-4 md:p-6 overflow-x-hidden">
        {children}
      </main>
    </div>
  );
}
