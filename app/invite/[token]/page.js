import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import InviteJoinClient from "@/components/tugas/InviteJoinClient";

export const dynamic = "force-dynamic";

export default async function InvitePage({ params }) {
  const resolvedParams = await params;
  const rawToken = typeof resolvedParams?.token === "string" ? resolvedParams.token : "";

  const reqHeaders = await headers();
  let session = null;

  try {
    session = await auth.api.getSession({
      headers: reqHeaders,
    });
  } catch (err) {
    console.error("InvitePage getSession error:", err);
  }

  if (!session?.user) {
    const callbackUrl = rawToken ? `/invite/${encodeURIComponent(rawToken)}` : "/tugas/kolaborasi";
    redirect(`/login?callbackUrl=${encodeURIComponent(callbackUrl)}`);
  }

  const safeUser = {
    id: session.user.id,
    name: session.user.name || "Pengguna",
    email: session.user.email || "",
  };

  return <InviteJoinClient token={rawToken} currentUser={safeUser} />;
}
