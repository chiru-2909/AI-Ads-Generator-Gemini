"use client"
import React from 'react'
import { useAuthContext } from '@/app/provider';
import { useRouter } from 'next/navigation';
import { SidebarProvider } from '@/components/ui/sidebar';
import AppHeader from '@/app/_components/AppHeader';
import { AppSidebar } from '@/app/_components/AppSidebar';

function DashboardProvider({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {

    const { user } = useAuthContext();
    const router = useRouter();

    React.useEffect(() => {
        // Wait until the auth state is ready before checking the user
        if (user === undefined) return;
        if (!user) {
            router.replace('/login');
        }
    }, [user, router])

    // While auth is not ready, show a loading state
    if (user === undefined) {
         return (
            <div className="flex items-center justify-center min-h-screen">
                <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary"></div>
            </div>
        );
    }

    // If ready and no user, the effect will redirect, but we can return null to avoid flicker
    if (!user) {
        return null;
    }

    return (
        <SidebarProvider>
            <AppSidebar />
            <main className='w-full'>
                <AppHeader />
                <div className='p-10'>{children}</div>
            </main>
        </SidebarProvider>
    )
}

export default DashboardProvider

