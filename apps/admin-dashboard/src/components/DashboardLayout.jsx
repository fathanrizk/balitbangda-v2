import React, { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import Header from './Header';
import { usePageSeo } from '../lib/seo';

const DashboardLayout = ({ headerContent, rightContent }) => {
    usePageSeo({
        title: 'Dashboard Admin — Balitbangda Provinsi Lampung',
        noIndex: true,
    });

    const location = useLocation();
    const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(true);
    const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

    // Automatically close mobile drawer when navigating to another page
    useEffect(() => {
        setIsMobileSidebarOpen(false);
    }, [location.pathname]);

    const toggleDesktopSidebar = () => setIsDesktopSidebarOpen((prev) => !prev);
    const toggleMobileSidebar = () => setIsMobileSidebarOpen((prev) => !prev);

    return (
        <div className="flex min-h-screen w-full overflow-x-hidden bg-background-light dark:bg-background-dark">
            <Sidebar
                isOpen={isDesktopSidebarOpen}
                mobileOpen={isMobileSidebarOpen}
                onCloseMobile={() => setIsMobileSidebarOpen(false)}
            />
            <main
                className={`flex-1 min-w-0 transition-all duration-300 ml-0 ${
                    isDesktopSidebarOpen ? 'lg:ml-64' : 'lg:ml-20'
                } bg-background-light dark:bg-background-dark min-h-screen flex flex-col font-display text-text-main dark:text-slate-100`}
            >
                <Header
                    content={headerContent}
                    rightContent={rightContent}
                    toggleSidebar={toggleDesktopSidebar}
                    toggleMobileSidebar={toggleMobileSidebar}
                    isSidebarOpen={isDesktopSidebarOpen}
                />
                <div className="p-4 sm:p-6 lg:p-8 space-y-5 lg:space-y-8 w-full max-w-full">
                    <Outlet />
                </div>
            </main>
        </div>
    );
};

export default DashboardLayout;
