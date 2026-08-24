"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export function LogoutButton() {
  const router = useRouter();
  async function handleLogout() {
    await createClient().auth.signOut();
    router.push("/");
    router.refresh();
  }
  return <button className="button secondary" onClick={handleLogout}>退出登录</button>;
}
