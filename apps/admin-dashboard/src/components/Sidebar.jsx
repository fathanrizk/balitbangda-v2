import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { authClient } from '../lib/auth';
import { useCurrentUser } from '../context/UserContext';

const Sidebar = ({ isOpen = true, mobileOpen = false, onCloseMobile }) => {
    const location = useLocation();
    const navigate = useNavigate();
    const { user } = useCurrentUser();

    const isSuperAdmin = user?.role !== 'ADMIN_BIDANG';

    const handleLogout = async () => {
        try {
            await authClient.signOut();
        } catch (err) {
            console.error('Logout error:', err);
        }
        onCloseMobile?.();
        navigate('/katalog', { replace: true });
    };

    const showLabels = isOpen || mobileOpen;

    return (
        <>
            {/* Mobile Backdrop */}
            {mobileOpen && (
                <div
                    className="lg:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
                    onClick={onCloseMobile}
                />
            )}

            <aside
                className={`bg-primary text-white flex flex-col fixed inset-y-0 left-0 z-50 transition-all duration-300 overflow-y-auto overflow-x-hidden w-64 ${
                    mobileOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
                } lg:translate-x-0 ${isOpen ? 'lg:w-64' : 'lg:w-20'}`}
            >
                <div className={`p-5 sm:p-6 flex items-center justify-between ${showLabels ? '' : 'lg:px-0 lg:justify-center'}`}>
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="size-10 shrink-0 bg-accent rounded-lg flex items-center justify-center text-primary">
                            <span className="material-symbols-outlined font-bold">account_balance</span>
                        </div>
                        {showLabels && (
                            <div className="whitespace-nowrap transition-opacity duration-300">
                                <h1 className="text-sm font-extrabold leading-tight uppercase tracking-wider">
                                    Balitbangda
                                </h1>
                                <p className="text-[10px] text-white/60 font-medium">Provinsi Lampung</p>
                            </div>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={onCloseMobile}
                        aria-label="Tutup Menu"
                        className="lg:hidden p-1.5 rounded-lg text-white/70 hover:bg-white/10 hover:text-white"
                    >
                        <span className="material-symbols-outlined text-xl">close</span>
                    </button>
                </div>

                <nav className={`flex-1 py-4 space-y-2 ${showLabels ? 'px-4' : 'lg:px-2'}`}>
                    <Link
                        to="/admin"
                        onClick={onCloseMobile}
                        className={`flex items-center gap-3 py-3 rounded-xl transition-all font-medium ${
                            showLabels ? 'px-4' : 'lg:justify-center'
                        } ${
                            location.pathname === '/admin'
                                ? 'bg-white/10 text-white font-semibold'
                                : 'text-white/70 hover:bg-white/5 hover:text-white'
                        }`}
                    >
                        <span className="material-symbols-outlined shrink-0">dashboard</span>
                        {showLabels && <span className="text-sm whitespace-nowrap">Dashboard</span>}
                    </Link>

                    <Link
                        to="/admin/katalog/tambah"
                        onClick={onCloseMobile}
                        className={`flex items-center gap-3 py-3 rounded-xl transition-all font-medium ${
                            showLabels ? 'px-4' : 'lg:justify-center'
                        } ${
                            location.pathname.includes('/admin/katalog')
                                ? 'bg-white/10 text-white font-semibold'
                                : 'text-white/70 hover:bg-white/5 hover:text-white'
                        }`}
                    >
                        <span className="material-symbols-outlined shrink-0">description</span>
                        {showLabels && <span className="text-sm whitespace-nowrap">Policy Paper</span>}
                    </Link>

                    {isSuperAdmin && (
                        <>
                            <Link
                                to="/admin/unit-kerja"
                                onClick={onCloseMobile}
                                className={`flex items-center gap-3 py-3 rounded-xl transition-all font-medium ${
                                    showLabels ? 'px-4' : 'lg:justify-center'
                                } ${
                                    location.pathname.includes('/admin/unit-kerja')
                                        ? 'bg-white/10 text-white font-semibold'
                                        : 'text-white/70 hover:bg-white/5 hover:text-white'
                                }`}
                            >
                                <span className="material-symbols-outlined shrink-0">corporate_fare</span>
                                {showLabels && <span className="text-sm whitespace-nowrap">Unit Kerja</span>}
                            </Link>

                            <Link
                                to="/admin/users"
                                onClick={onCloseMobile}
                                className={`flex items-center gap-3 py-3 rounded-xl transition-all font-medium ${
                                    showLabels ? 'px-4' : 'lg:justify-center'
                                } ${
                                    location.pathname.includes('/admin/users')
                                        ? 'bg-white/10 text-white font-semibold'
                                        : 'text-white/70 hover:bg-white/5 hover:text-white'
                                }`}
                            >
                                <span className="material-symbols-outlined shrink-0">manage_accounts</span>
                                {showLabels && <span className="text-sm whitespace-nowrap">User Management</span>}
                            </Link>
                        </>
                    )}

                    <div className="pt-3 mt-3 border-t border-white/10">
                        <Link
                            to="/katalog"
                            onClick={onCloseMobile}
                            className={`flex items-center gap-3 py-3 rounded-xl text-white/70 hover:bg-white/5 hover:text-white transition-all font-medium ${
                                showLabels ? 'px-4' : 'lg:justify-center'
                            }`}
                        >
                            <span className="material-symbols-outlined shrink-0">public</span>
                            {showLabels && <span className="text-sm whitespace-nowrap">Lihat Katalog Publik</span>}
                        </Link>
                        <Link
                            to="/rekap"
                            onClick={onCloseMobile}
                            className={`flex items-center gap-3 py-3 rounded-xl text-white/70 hover:bg-white/5 hover:text-white transition-all font-medium ${
                                showLabels ? 'px-4' : 'lg:justify-center'
                            }`}
                        >
                            <span className="material-symbols-outlined shrink-0">table_chart</span>
                            {showLabels && <span className="text-sm whitespace-nowrap">Rekap Tabel</span>}
                        </Link>
                    </div>
                </nav>

                {/* User Badge & Logout */}
                <div className={`p-4 border-t border-white/10 space-y-3 ${showLabels ? '' : 'lg:flex lg:flex-col lg:items-center'}`}>
                    {showLabels && user && (
                        <div className="px-3 py-2.5 rounded-xl bg-white/5 border border-white/10">
                            <p className="text-xs font-bold text-white truncate">{user.name}</p>
                            <p className="text-[10px] text-amber-300 font-semibold mt-0.5 truncate">
                                {user.role === 'SUPER_ADMIN'
                                    ? 'Super Admin'
                                    : `Admin Bidang · ${user.unitKerjaName || 'Belum diatur'}`}
                            </p>
                        </div>
                    )}
                    <button
                        onClick={handleLogout}
                        className={`flex items-center gap-3 py-3 rounded-xl text-red-400 hover:bg-red-500/10 transition-all font-medium ${
                            showLabels ? 'w-full px-4' : 'lg:justify-center lg:w-12 lg:h-12'
                        }`}
                    >
                        <span className="material-symbols-outlined text-sm shrink-0">logout</span>
                        {showLabels && <span className="text-sm whitespace-nowrap">Logout</span>}
                    </button>
                </div>
            </aside>
        </>
    );
};

export default Sidebar;
