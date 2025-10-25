"use client"
import { useAuthContext } from "@/app/provider";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function Home() {
  const router = useRouter();
  const { user } = useAuthContext();

  useEffect(() => {
    // Only redirect once the auth state is determined
    if (user === undefined) return;
    
    if (user) {
      // User is authenticated, redirect to dashboard
      router.replace("/app");
    } else {
      // User is not authenticated, redirect to login
      router.replace("/login");
    }
  }, [user, router]);


  // Show a loading spinner while checking authentication state
  return (
    <div className="flex items-center justify-center min-h-screen">
      <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
    </div>
  );
}

