import React from 'react';
import { useCurrentUser } from '../context/UserContext';

const Header = ({ content, rightContent, toggleSidebar, isSidebarOpen }) => {
    const { user } = useCurrentUser();

    return (
        <header className="h-16 border-b border-neutral-soft dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 z-10 flex items-center justify-between px-8 transition-all duration-300">
            <div className="flex items-center gap-4">
                <button
                    onClick={toggleSidebar}
                    className="p-2 -ml-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg flex items-center justify-center transition-colors"
                >
                    <span className="material-symbols-outlined">
                        {isSidebarOpen ? 'menu_open' : 'menu'}
                    </span>
                </button>
                {content ? (
                    content
                ) : (
                    <span className="text-xl font-bold text-slate-800 dark:text-white">
                        Dashboard Admin
                    </span>
                )}
            </div>
            {rightContent ? (
                rightContent
            ) : (
                <div className="flex items-center gap-3">
                    {user && (
                        <div className="flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200">
                            <span className="material-symbols-outlined text-base text-primary">
                                {user.role === 'SUPER_ADMIN' ? 'verified_user' : 'badge'}
                            </span>
                            <span>{user.name}</span>
                            <span className="text-slate-400">·</span>
                            <span className="text-primary">
                                {user.role === 'SUPER_ADMIN'
                                    ? 'Super Admin'
                                    : user.unitKerjaName || 'Admin Bidang'}
                            </span>
                        </div>
                    )}
                </div>
            )}
        </header>
    );
};

export default Header;
