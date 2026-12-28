import React from 'react';
import { useCurrentUser } from '../context/UserContext';

const Header = ({ content, rightContent, toggleSidebar, toggleMobileSidebar, isSidebarOpen }) => {
    const { user } = useCurrentUser();

    return (
        <header className="h-14 sm:h-16 border-b border-neutral-soft dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 z-20 flex items-center justify-between gap-2 px-4 sm:px-6 lg:px-8 transition-all duration-300">
            <div className="flex items-center gap-2 sm:gap-4 min-w-0">
                {/* Mobile drawer button */}
                <button
                    type="button"
                    onClick={toggleMobileSidebar}
                    aria-label="Buka Menu"
                    className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg flex items-center justify-center transition-colors shrink-0"
                >
                    <span className="material-symbols-outlined">menu</span>
                </button>
                {/* Desktop collapse button */}
                <button
                    type="button"
                    onClick={toggleSidebar}
                    aria-label="Toggle Sidebar"
                    className="hidden lg:flex p-2 -ml-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg items-center justify-center transition-colors shrink-0"
                >
                    <span className="material-symbols-outlined">
                        {isSidebarOpen ? 'menu_open' : 'menu'}
                    </span>
                </button>
                <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 truncate text-sm sm:text-base">
                    {content ? (
                        content
                    ) : (
                        <span className="text-base sm:text-xl font-bold text-slate-800 dark:text-white truncate">
                            Dashboard Admin
                        </span>
                    )}
                </div>
            </div>
            <div className="shrink-0">
                {rightContent ? (
                    rightContent
                ) : (
                    <div className="flex items-center gap-2 sm:gap-3">
                        {user && (
                            <div className="flex items-center gap-1.5 sm:gap-2 text-xs font-semibold px-2.5 sm:px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 max-w-[160px] sm:max-w-none">
                                <span className="material-symbols-outlined text-base text-primary shrink-0">
                                    {user.role === 'SUPER_ADMIN' ? 'verified_user' : 'badge'}
                                </span>
                                <span className="truncate">{user.name}</span>
                                <span className="hidden sm:inline text-slate-400">·</span>
                                <span className="hidden sm:inline text-primary">
                                    {user.role === 'SUPER_ADMIN'
                                        ? 'Super Admin'
                                        : user.unitKerjaName || 'Admin Bidang'}
                                </span>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </header>
    );
};

export default Header;
