import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AdminLoginForm } from "@/app/admin/login/AdminLoginForm";
import { isAdminAuthenticated, isAdminConfigured } from "@/lib/adminAuth";
import { safeNextPath } from "@/lib/safeNextPath";

type PageProps = {
  searchParams: Promise<{ next?: string }>;
};

export default async function AdminLoginPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const nextPath = safeNextPath(params.next);

  if (await isAdminAuthenticated()) {
    redirect(nextPath);
  }

  return (
    <Suspense fallback={<div className="px-6 py-16 text-sm text-arc-charcoal/60">Loading…</div>}>
      <AdminLoginForm configured={isAdminConfigured()} />
    </Suspense>
  );
}
