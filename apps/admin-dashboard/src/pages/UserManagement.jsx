import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../lib/api';
import { useCurrentUser } from '../context/UserContext';

const UserManagement = ({ showAddModal, onCloseAddModal }) => {
    const { user: currentUser } = useCurrentUser();
    const [users, setUsers] = useState([]);
    const [unitKerjaList, setUnitKerjaList] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const [modalOpen, setModalOpen] = useState(false);
    const [editingUser, setEditingUser] = useState(null);
    const [saving, setSaving] = useState(false);
    const [formError, setFormError] = useState('');
    const [form, setForm] = useState({
        name: '',
        email: '',
        password: '',
        role: 'ADMIN_BIDANG',
        unitKerjaId: '',
    });

    const fetchData = useCallback(async () => {
        setLoading(true);
        setError('');
        try {
            const [usersData, unitsData] = await Promise.all([
                api.get('/users'),
                api.get('/unit-kerja'),
            ]);
            setUsers(usersData || []);
            setUnitKerjaList(unitsData || []);
        } catch (err) {
            setError(err.message || 'Gagal memuat data pengguna.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    useEffect(() => {
        if (showAddModal) {
            setEditingUser(null);
            setForm({
                name: '',
                email: '',
                password: '',
                role: 'ADMIN_BIDANG',
                unitKerjaId: '',
            });
            setFormError('');
            setModalOpen(true);
        }
    }, [showAddModal]);

    const closeModal = () => {
        setModalOpen(false);
        setEditingUser(null);
        onCloseAddModal?.();
    };

    const openEditModal = (u) => {
        setEditingUser(u);
        setForm({
            name: u.name || '',
            email: u.email || '',
            password: '',
            role: u.role || 'SUPER_ADMIN',
            unitKerjaId: u.unitKerjaId || '',
        });
        setFormError('');
        setModalOpen(true);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setFormError('');
        setSaving(true);
        try {
            if (editingUser) {
                await api.put(`/users/${editingUser.id}`, {
                    name: form.name,
                    email: form.email,
                    ...(form.password ? { password: form.password } : {}),
                    role: form.role,
                    unitKerjaId: form.role === 'ADMIN_BIDANG' ? form.unitKerjaId : null,
                });
            } else {
                await api.post('/users', {
                    name: form.name,
                    email: form.email,
                    password: form.password,
                    role: form.role,
                    unitKerjaId: form.role === 'ADMIN_BIDANG' ? form.unitKerjaId : null,
                });
            }
            closeModal();
            fetchData();
        } catch (err) {
            setFormError(err.message || 'Gagal menyimpan pengguna.');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (u) => {
        if (!window.confirm(`Hapus akun "${u.name}" (${u.email})?`)) return;
        try {
            await api.delete(`/users/${u.id}`);
            fetchData();
        } catch (err) {
            alert(err.message || 'Gagal menghapus pengguna.');
        }
    };

    if (currentUser?.role !== 'SUPER_ADMIN') {
        return (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-10 text-center">
                <span className="material-symbols-outlined text-4xl text-amber-500">lock</span>
                <h3 className="text-lg font-bold mt-2">Akses Terbatas</h3>
                <p className="text-sm text-slate-500 mt-1">
                    Halaman Manajemen Pengguna hanya dapat diakses oleh Super Admin.
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {error && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-600 text-sm font-medium">
                    {error}
                </div>
            )}

            <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 overflow-hidden">
                {/* Mobile Card List (< md) */}
                <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
                    {loading ? (
                        <div className="px-4 py-12 text-center text-sm text-slate-400">
                            Memuat daftar pengguna...
                        </div>
                    ) : users.length === 0 ? (
                        <div className="px-4 py-12 text-center text-sm text-slate-400">
                            Belum ada pengguna.
                        </div>
                    ) : (
                        users.map((u) => (
                            <div key={u.id} className="p-4 space-y-3">
                                <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                                            <span className="truncate">{u.name}</span>
                                            {u.id === currentUser?.id && (
                                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-500">
                                                    Anda
                                                </span>
                                            )}
                                        </p>
                                        <p className="text-xs text-slate-500 truncate mt-0.5">{u.email}</p>
                                    </div>
                                    {u.role === 'SUPER_ADMIN' ? (
                                        <span className="shrink-0 inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold bg-primary/10 text-primary">
                                            Super Admin
                                        </span>
                                    ) : (
                                        <span className="shrink-0 inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800">
                                            Admin Bidang
                                        </span>
                                    )}
                                </div>
                                <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                                    <span className="material-symbols-outlined text-sm text-slate-400">corporate_fare</span>
                                    <span>{u.role === 'SUPER_ADMIN' ? 'Semua Bidang' : u.unitKerjaName || '-'}</span>
                                </p>
                                <div className="flex items-center gap-2 pt-1">
                                    <button
                                        onClick={() => openEditModal(u)}
                                        className="flex-1 py-2 px-3 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors"
                                    >
                                        <span className="material-symbols-outlined text-base">edit</span>
                                        Edit Akun
                                    </button>
                                    <button
                                        onClick={() => handleDelete(u)}
                                        disabled={u.id === currentUser?.id}
                                        className="flex-1 py-2 px-3 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors disabled:opacity-30"
                                    >
                                        <span className="material-symbols-outlined text-base">delete</span>
                                        Hapus
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                {/* Desktop Table (>= md) */}
                <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                        <thead>
                            <tr className="bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800">
                                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                    Nama & Email
                                </th>
                                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                    Role
                                </th>
                                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                                    Unit Kerja / Bidang
                                </th>
                                <th className="px-6 py-4 text-[11px] font-bold uppercase tracking-wider text-slate-500 text-right">
                                    Aksi
                                </th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {loading ? (
                                <tr>
                                    <td colSpan="4" className="px-6 py-12 text-center text-sm text-slate-400">
                                        Memuat daftar pengguna...
                                    </td>
                                </tr>
                            ) : users.length === 0 ? (
                                <tr>
                                    <td colSpan="4" className="px-6 py-12 text-center text-sm text-slate-400">
                                        Belum ada pengguna.
                                    </td>
                                </tr>
                            ) : (
                                users.map((u) => (
                                    <tr key={u.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/30">
                                        <td className="px-6 py-4">
                                            <p className="text-sm font-bold text-slate-900 dark:text-white">
                                                {u.name}
                                                {u.id === currentUser?.id && (
                                                    <span className="ml-2 text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-500">
                                                        Anda
                                                    </span>
                                                )}
                                            </p>
                                            <p className="text-xs text-slate-400">{u.email}</p>
                                        </td>
                                        <td className="px-6 py-4">
                                            {u.role === 'SUPER_ADMIN' ? (
                                                <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary">
                                                    Super Admin
                                                </span>
                                            ) : (
                                                <span className="inline-flex px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                                                    Admin Bidang
                                                </span>
                                            )}
                                        </td>
                                        <td className="px-6 py-4 text-sm text-slate-600 dark:text-slate-400">
                                            {u.role === 'SUPER_ADMIN'
                                                ? 'Semua Bidang'
                                                : u.unitKerjaName || '-'}
                                        </td>
                                        <td className="px-6 py-4 text-right">
                                            <div className="flex justify-end gap-2">
                                                <button
                                                    onClick={() => openEditModal(u)}
                                                    className="p-2 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors"
                                                    title="Edit Role / Bidang"
                                                >
                                                    <span className="material-symbols-outlined text-[18px]">edit</span>
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(u)}
                                                    disabled={u.id === currentUser?.id}
                                                    className="p-2 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition-colors disabled:opacity-30"
                                                    title="Hapus Akun"
                                                >
                                                    <span className="material-symbols-outlined text-[18px]">delete</span>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {/* Modal Tambah / Edit Pengguna */}
            {modalOpen && (
                <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 rounded-2xl shadow-xl border border-slate-200 dark:border-slate-800 w-full max-w-md overflow-hidden">
                        <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                            <h3 className="font-bold text-slate-800 dark:text-white">
                                {editingUser ? 'Edit Pengguna' : 'Tambah Akun Admin / Bidang'}
                            </h3>
                            <button onClick={closeModal} className="text-slate-400 hover:text-slate-600">
                                <span className="material-symbols-outlined">close</span>
                            </button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-6 space-y-4">
                            {formError && (
                                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-xs font-medium">
                                    {formError}
                                </div>
                            )}
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                                    Nama Lengkap *
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={form.name}
                                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm outline-none focus:border-primary"
                                    placeholder="Contoh: Admin Bidang Ekonomi"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                                    Email Login *
                                </label>
                                <input
                                    type="email"
                                    required
                                    value={form.email}
                                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm outline-none focus:border-primary"
                                    placeholder="ekonomi@balitbangda.go.id"
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                                    {editingUser
                                        ? 'Reset Password Baru (opsional, min. 8 karakter)'
                                        : 'Password Awal * (min. 8 karakter)'}
                                </label>
                                <input
                                    type="password"
                                    required={!editingUser}
                                    minLength={editingUser ? (form.password ? 8 : undefined) : 8}
                                    value={form.password}
                                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm outline-none focus:border-primary"
                                    placeholder={
                                        editingUser
                                            ? 'Kosongkan jika tidak ingin mengubah password'
                                            : 'Minimal 8 karakter'
                                    }
                                />
                            </div>
                            <div className="space-y-1.5">
                                <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                                    Role / Hak Akses *
                                </label>
                                <select
                                    value={form.role}
                                    onChange={(e) => setForm({ ...form, role: e.target.value })}
                                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm outline-none focus:border-primary"
                                >
                                    <option value="ADMIN_BIDANG">Admin Bidang (Hanya kelola dokumen bidangnya)</option>
                                    <option value="SUPER_ADMIN">Super Admin (Akses penuh seluruh sistem)</option>
                                </select>
                            </div>
                            {form.role === 'ADMIN_BIDANG' && (
                                <div className="space-y-1.5">
                                    <label className="text-xs font-bold text-slate-600 dark:text-slate-300">
                                        Unit Kerja / Bidang *
                                    </label>
                                    <select
                                        required
                                        value={form.unitKerjaId}
                                        onChange={(e) => setForm({ ...form, unitKerjaId: e.target.value })}
                                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm outline-none focus:border-primary"
                                    >
                                        <option value="">Pilih Unit Kerja / Bidang</option>
                                        {unitKerjaList.map((uk) => (
                                            <option key={uk.id} value={uk.id}>
                                                {uk.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}
                            <div className="pt-4 flex justify-end gap-3">
                                <button
                                    type="button"
                                    onClick={closeModal}
                                    className="px-4 py-2 rounded-lg text-sm font-semibold text-slate-500 hover:bg-slate-100"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    disabled={saving}
                                    className="px-5 py-2 rounded-lg bg-primary text-white text-sm font-bold hover:opacity-90 disabled:opacity-50"
                                >
                                    {saving ? 'Menyimpan...' : 'Simpan'}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default UserManagement;
