'use client';

import { startTransition, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: 'admin' | 'penghuni';
  room_id: number | null;
}

interface Room {
  id: number;
  room_number: string;
  price: number;
  status: string;
  tenant_name: string | null;
  tenant_phone: string | null;
  due_day: number;
}

interface InviteCode {
  id: number;
  code: string;
  room_id: number;
  is_used: boolean;
  rooms?: { room_number: string };
}

interface Payment {
  id: number;
  room_id: number;
  month_year: string;
  amount: number;
  status: string;
  proof_url: string | null;
  verified_at: string | null;
  rooms?: { room_number: string; tenant_name: string | null };
}

interface Announcement {
  id: number | string;
  title: string;
  content: string;
  created_at: string;
  target_room_id: number | null;
  is_auto_reminder?: boolean;
  reminder_badge?: string;
}

export default function KostApp() {
  // State Autentikasi
  const [currentUser, setCurrentUser] = useState<Profile | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authLoading, setAuthLoading] = useState(false);

  // Input Login & Registrasi
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');

  // State Data Utama
  const [activeTab, setActiveTab] = useState<'rooms' | 'invites' | 'payments' | 'announcements'>('rooms');
  const [rooms, setRooms] = useState<Room[]>([]);
  const [inviteCodes, setInviteCodes] = useState<InviteCode[]>([]);
  const [tenants, setTenants] = useState<Profile[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(false);

  // State Edit Kamar (Admin)
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [roomStatus, setRoomStatus] = useState('kosong');
  const [roomPrice, setRoomPrice] = useState(800000);
  const [roomDueDay, setRoomDueDay] = useState(10);

  // State Buat Kode Undangan (Admin)
  const [inviteRoomId, setInviteRoomId] = useState('');

  // State Pembayaran & Upload Bukti TF
  // Label bulan diisi setelah mount agar prerender tidak membaca jam sistem.
  const [currentMonthLabel, setCurrentMonthLabel] = useState('');
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [monthYear, setMonthYear] = useState('');
  const [payAmount, setPayAmount] = useState(800000);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [autoReminders, setAutoReminders] = useState<Announcement[]>([]);

  // State Pengumuman Manual (Admin)
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [annTargetRoom, setAnnTargetRoom] = useState<string>(''); // '' = Semua Kamar

  useEffect(() => {
    const saved = localStorage.getItem('kost_user');
    if (saved) {
      const parsed: Profile = JSON.parse(saved);
      setCurrentUser(parsed);
      if (parsed.role === 'penghuni') {
        setActiveTab('announcements'); // Penghuni langsung melihat papan pengumuman saat masuk
        if (parsed.room_id) setSelectedRoomId(String(parsed.room_id));
      }
    }
  }, []);

  useEffect(() => {
    const label = new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
    startTransition(() => {
      setCurrentMonthLabel(label);
      setMonthYear((current) => current || label);
    });
  }, []);

  const fetchAllData = async () => {
    setLoading(true);
    const [roomsRes, paymentsRes, annRes, invitesRes, tenantsRes] = await Promise.all([
      supabase.from('rooms').select('*').order('id', { ascending: true }),
      supabase.from('payments').select('*, rooms(room_number, tenant_name)').order('id', { ascending: false }),
      supabase.from('announcements').select('*').order('created_at', { ascending: false }),
      supabase.from('invite_codes').select('*, rooms(room_number)').order('id', { ascending: false }),
      supabase.from('profiles').select('*').eq('role', 'penghuni'),
    ]);

    if (roomsRes.data) setRooms(roomsRes.data);
    if (paymentsRes.data) setPayments(paymentsRes.data);
    if (annRes.data) setAnnouncements(annRes.data);
    if (invitesRes.data) setInviteCodes(invitesRes.data);
    if (tenantsRes.data) setTenants(tenantsRes.data);
    setLoading(false);
  };

  useEffect(() => {
    if (currentUser) {
      fetchAllData();
    }
  }, [currentUser]);

  // --- GENERATE PENGUMUMAN PENGINGAT OTOMATIS H-1 & HARI H (KHUSUS KAMAR TERKAIT) ---
  useEffect(() => {
    if (!currentMonthLabel) return;

    const today = new Date();
    const currentDay = today.getDate();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    const tomorrowDay = tomorrow.getDate();

    const autoList: Announcement[] = [];

    rooms
      .filter((r) => r.status === 'terisi')
      .forEach((room) => {
        const alreadyPaidThisMonth = payments.some(
          (p) =>
            p.room_id === room.id &&
            p.status === 'Lunas' &&
            p.month_year.toLowerCase() === currentMonthLabel.toLowerCase()
        );

        if (alreadyPaidThisMonth) return;

        const due = room.due_day || 10;
        let badge = '';
        let judul = '';
        let isi = '';

        if (tomorrowDay === due) {
          badge = 'PENGINGAT H-1';
          judul = `Pengingat Pembayaran Kost ${room.room_number} (Jatuh Tempo Besok)`;
          isi = `Halo ${room.tenant_name || 'Penghuni'}, besok (Tanggal ${due}) adalah jatuh tempo pembayaran sewa kost periode ${currentMonthLabel} sebesar Rp ${Number(room.price).toLocaleString('id-ID')}. Mohon segera lakukan pembayaran dan unggah bukti transfer melalui menu Upload Bukti TF.`;
        } else if (currentDay === due) {
          badge = 'JATUH TEMPO HARI H';
          judul = `Jatuh Tempo Pembayaran Kost ${room.room_number} (Hari Ini)`;
          isi = `Halo ${room.tenant_name || 'Penghuni'}, HARI INI (Tanggal ${due}) adalah batas jatuh tempo pembayaran sewa kost periode ${currentMonthLabel} sebesar Rp ${Number(room.price).toLocaleString('id-ID')}. Silakan unggah bukti transfer agar status segera terverifikasi Lunas.`;
        } else if (currentDay > due) {
          badge = 'TAGIHAN LEWAT JATUH TEMPO';
          judul = `Tagihan Kost ${room.room_number} Belum Lunas`;
          isi = `Halo ${room.tenant_name || 'Penghuni'}, pembayaran sewa kost periode ${currentMonthLabel} sebesar Rp ${Number(room.price).toLocaleString('id-ID')} telah melewati tanggal jatuh tempo (Tanggal ${due}). Mohon segera selesaikan pembayaran dan unggah bukti transfer.`;
        }

        if (badge) {
          autoList.push({
            id: `auto-reminder-${room.id}`,
            title: judul,
            content: isi,
            created_at: today.toISOString(),
            target_room_id: room.id, // HANYA TAMPIL UNTUK KAMAR INI!
            is_auto_reminder: true,
            reminder_badge: badge,
          });
        }
      });

    startTransition(() => setAutoReminders(autoList));
  }, [rooms, payments, currentMonthLabel]);

  // Gabungkan Pengumuman Otomatis (Tagihan H-1/Hari H) + Pengumuman Manual dari Database
  const combinedAnnouncements: Announcement[] = [
    ...autoReminders,
    ...announcements,
  ];

  // Filter visibilitas pengumuman:
  // - Admin melihat semua pengumuman
  // - Penghuni HANYA melihat pengumuman umum (target_room_id === null) + pengumuman khusus kamarnya sendiri!
  const visibleAnnouncements =
    currentUser?.role === 'admin'
      ? combinedAnnouncements
      : combinedAnnouncements.filter(
          (ann) => ann.target_room_id === null || ann.target_room_id === currentUser?.room_id
        );

  // --- PROSES LOGIN ---
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('email', loginEmail.trim().toLowerCase())
      .eq('password', loginPassword)
      .single();

    setAuthLoading(false);
    if (error || !data) {
      alert('Email atau password salah, atau akun sudah dihapus oleh Pemilik Kost.');
      return;
    }

    localStorage.setItem('kost_user', JSON.stringify(data));
    setCurrentUser(data);
    if (data.role === 'penghuni') {
      setActiveTab('announcements');
      if (data.room_id) setSelectedRoomId(String(data.room_id));
    } else {
      setActiveTab('rooms');
    }
  };

  // --- PROSES REGISTRASI ---
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);

    const { data: codeData, error: codeErr } = await supabase
      .from('invite_codes')
      .select('*')
      .eq('code', inviteCodeInput.trim().toUpperCase())
      .eq('is_used', false)
      .single();

    if (codeErr || !codeData) {
      setAuthLoading(false);
      alert('Kode undangan tidak valid atau sudah pernah dipakai!');
      return;
    }

    const { data: newUser, error: regErr } = await supabase
      .from('profiles')
      .insert({
        email: regEmail.trim().toLowerCase(),
        password: regPassword,
        full_name: regName,
        role: 'penghuni',
        room_id: codeData.room_id,
      })
      .select()
      .single();

    if (regErr || !newUser) {
      setAuthLoading(false);
      alert('Gagal mendaftar: ' + regErr?.message);
      return;
    }

    await Promise.all([
      supabase.from('invite_codes').update({ is_used: true }).eq('id', codeData.id),
      supabase
        .from('rooms')
        .update({ status: 'terisi', tenant_name: regName, tenant_phone: regPhone })
        .eq('id', codeData.room_id),
    ]);

    setAuthLoading(false);
    localStorage.setItem('kost_user', JSON.stringify(newUser));
    setCurrentUser(newUser);
    setActiveTab('announcements');
    setSelectedRoomId(String(newUser.room_id));
  };

  const handleLogout = () => {
    localStorage.removeItem('kost_user');
    setCurrentUser(null);
    setLoginEmail('');
    setLoginPassword('');
  };

  // --- ADMIN: BUAT KODE UNDANGAN ---
  const handleGenerateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteRoomId) return alert('Pilih kamar kosong terlebih dahulu!');
    const randomCode = `KOST-K${inviteRoomId.padStart(2, '0')}-${Math.floor(1000 + Math.random() * 9000)}`;
    await supabase.from('invite_codes').insert({ code: randomCode, room_id: Number(inviteRoomId), is_used: false });
    setInviteRoomId('');
    fetchAllData();
  };

  // --- ADMIN: HAPUS AKUN PENGHUNI KELUAR ---
  const handleRemoveTenant = async (tenant: Profile) => {
    if (!confirm(`Yakin ingin menghapus akun ${tenant.full_name} dan mengosongkan kamarnya?`)) return;
    await supabase.from('profiles').delete().eq('id', tenant.id);
    if (tenant.room_id) {
      await supabase
        .from('rooms')
        .update({ status: 'kosong', tenant_name: null, tenant_phone: null })
        .eq('id', tenant.room_id);
    }
    fetchAllData();
  };

  // --- ADMIN: EDIT KAMAR & TANGGAL JATUH TEMPO ---
  const handleEditRoom = (room: Room) => {
    setEditingRoom(room);
    setRoomStatus(room.status);
    setRoomPrice(room.price);
    setRoomDueDay(room.due_day || 10);
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
  e.preventDefault();
  if (!editingRoom) return;

  const { error } = await supabase
    .from('rooms')
    .update({
      status: roomStatus,
      price: Number(roomPrice),
      due_day: Number(roomDueDay),
      tenant_name: roomStatus === 'kosong' ? null : editingRoom.tenant_name,
      tenant_phone: roomStatus === 'kosong' ? null : editingRoom.tenant_phone,
    })
    .eq('id', editingRoom.id);

  if (error) {
    alert('Gagal menyimpan pengaturan kamar: ' + error.message);
    return;
  }

  setEditingRoom(null);
  await fetchAllData();
};

  // --- KIRIM BUKTI TRANSFER ---
  const handleAddPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetRoomId = currentUser?.role === 'penghuni' ? currentUser.room_id : Number(selectedRoomId);
    if (!targetRoomId) return alert('Pilih kamar terlebih dahulu!');
    setUploading(true);

    let uploadedUrl: string | null = null;
    if (proofFile) {
      const fileExt = proofFile.name.split('.').pop();
      const fileName = `kamar-${targetRoomId}-${Date.now()}.${fileExt}`;
      const { error: uploadError } = await supabase.storage.from('bukti-transfer').upload(fileName, proofFile);
      if (uploadError) {
        alert('Gagal upload bukti: ' + uploadError.message);
        setUploading(false);
        return;
      }
      const { data: publicUrlData } = supabase.storage.from('bukti-transfer').getPublicUrl(fileName);
      uploadedUrl = publicUrlData.publicUrl;
    }

    await supabase.from('payments').insert({
      room_id: targetRoomId,
      month_year: monthYear,
      amount: payAmount,
      status: 'Menunggu Verifikasi',
      proof_url: uploadedUrl,
    });

    setProofFile(null);
    setUploading(false);
    alert('Bukti transfer terkirim! Menunggu verifikasi Pemilik Kost.');
    fetchAllData();
  };

  const handleVerifyPayment = async (paymentId: number) => {
    await supabase
      .from('payments')
      .update({ status: 'Lunas', verified_at: new Date().toISOString() })
      .eq('id', paymentId);
    fetchAllData();
  };

  // --- ADMIN: BUAT PENGUMUMAN (BISA UMUM ATAU KHUSUS KAMAR TERTENTU) ---
  const handleAddAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle || !annContent) return;
    await supabase.from('announcements').insert({
      title: annTitle,
      content: annContent,
      target_room_id: annTargetRoom ? Number(annTargetRoom) : null,
    });
    setAnnTitle('');
    setAnnContent('');
    setAnnTargetRoom('');
    fetchAllData();
  };

  const handleDeleteAnnouncement = async (id: number | string) => {
    if (typeof id === 'string') return; // Pengumuman otomatis hilang sendiri setelah Lunas
    await supabase.from('announcements').delete().eq('id', id);
    fetchAllData();
  };

  // =========================================================================
  // HALAMAN LOGIN & REGISTRASI
  // =========================================================================
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 text-slate-800">
        <div className="bg-white max-w-md w-full rounded-2xl shadow-lg border border-slate-200 overflow-hidden">
          <div className="bg-emerald-700 text-white p-6 text-center">
            <h1 className="text-xl font-bold">Sistem Informasi Kost</h1>
            <p className="text-emerald-100 text-xs mt-1">Portal Pemilik Kost & Penghuni (10 Kamar)</p>
          </div>

          <div className="grid grid-cols-2 border-b border-slate-200 text-sm font-medium">
            <button
              onClick={() => setAuthMode('login')}
              className={`py-3 text-center transition ${
                authMode === 'login' ? 'text-emerald-700 border-b-2 border-emerald-700 bg-emerald-50/40' : 'text-slate-500'
              }`}
            >
              Masuk (Login)
            </button>
            <button
              onClick={() => setAuthMode('register')}
              className={`py-3 text-center transition ${
                authMode === 'register' ? 'text-emerald-700 border-b-2 border-emerald-700 bg-emerald-50/40' : 'text-slate-500'
              }`}
            >
              Daftar Penghuni Baru
            </button>
          </div>

          <div className="p-6">
            {authMode === 'login' ? (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium mb-1">Email</label>
                  <input
                    type="email"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="Masukkan email akun"
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Password</label>
                  <input
                    type="password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full bg-emerald-700 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-emerald-800"
                >
                  {authLoading ? 'Memeriksa...' : 'Masuk ke Sistem'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleRegister} className="space-y-3">
                <div className="bg-amber-50 border border-amber-200 p-3 rounded-lg text-xs text-amber-800">
                  Masukkan <strong>Kode Undangan</strong> dari Pemilik Kost untuk mendaftar.
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Kode Undangan Kost</label>
                  <input
                    type="text"
                    value={inviteCodeInput}
                    onChange={(e) => setInviteCodeInput(e.target.value)}
                    placeholder="Contoh: KOST-K01-4821"
                    className="w-full border rounded-lg px-3 py-2 text-sm uppercase font-mono"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Nama Lengkap</label>
                  <input
                    type="text"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">No. WhatsApp</label>
                  <input
                    type="text"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value)}
                    placeholder="08123456789"
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Email (untuk Login)</label>
                  <input
                    type="email"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">Buat Password</label>
                  <input
                    type="password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    className="w-full border rounded-lg px-3 py-2 text-sm"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full bg-emerald-700 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-emerald-800"
                >
                  {authLoading ? 'Mendaftarkan...' : 'Daftar & Masuk'}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  const myRoom = rooms.find((r) => r.id === currentUser.room_id);
  const visiblePayments =
    currentUser.role === 'admin' ? payments : payments.filter((p) => p.room_id === currentUser.room_id);
  const autoReminderCount = visibleAnnouncements.filter((a) => a.is_auto_reminder).length;
  const occupiedRoomCount = rooms.filter((r) => r.status === 'terisi').length;
  const monthlyIncome = payments
    .filter(
      (p) =>
        p.status === 'Lunas' &&
        p.month_year.toLowerCase() === currentMonthLabel.toLowerCase()
    )
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      {/* Header */}
      <header className="bg-emerald-700 text-white shadow-md">
        <div className="max-w-6xl mx-auto px-6 py-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold">Sistem Informasi Kost</h1>
              <span className="text-xs bg-emerald-900/70 px-2.5 py-0.5 rounded-full uppercase">
                {currentUser.role === 'admin' ? 'Pemilik Kost' : `Penghuni • ${myRoom?.room_number || ''}`}
              </span>
            </div>
            <p className="text-emerald-100 text-xs mt-1">Halo, {currentUser.full_name}</p>
          </div>
          <button
            onClick={handleLogout}
            className="bg-white/15 hover:bg-white/25 text-white px-4 py-2 rounded-lg text-xs font-medium self-start sm:self-auto"
          >
            Keluar (Logout)
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-6">
        {/* MENU NAVIGASI */}
        {currentUser.role === 'admin' ? (
          <div className="flex gap-2 border-b border-slate-200 mb-6 overflow-x-auto">
            <button
              onClick={() => setActiveTab('rooms')}
              className={`px-4 py-2.5 text-sm font-medium rounded-t-lg whitespace-nowrap ${
                activeTab === 'rooms' ? 'bg-white text-emerald-700 border border-b-white' : 'text-slate-600'
              }`}
            >
              10 Kamar Kost
            </button>
            <button
              onClick={() => setActiveTab('invites')}
              className={`px-4 py-2.5 text-sm font-medium rounded-t-lg whitespace-nowrap ${
                activeTab === 'invites' ? 'bg-white text-emerald-700 border border-b-white' : 'text-slate-600'
              }`}
            >
              Kode Penghuni & Akun
            </button>
            <button
              onClick={() => setActiveTab('payments')}
              className={`px-4 py-2.5 text-sm font-medium rounded-t-lg whitespace-nowrap ${
                activeTab === 'payments' ? 'bg-white text-emerald-700 border border-b-white' : 'text-slate-600'
              }`}
            >
              Verifikasi Pembayaran
            </button>
            <button
              onClick={() => setActiveTab('announcements')}
              className={`px-4 py-2.5 text-sm font-medium rounded-t-lg whitespace-nowrap flex items-center gap-2 ${
                activeTab === 'announcements' ? 'bg-white text-emerald-700 border border-b-white' : 'text-slate-600'
              }`}
            >
              <span>Papan Pengumuman</span>
              {autoReminderCount > 0 && (
                <span className="bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                  {autoReminderCount} Jatuh Tempo
                </span>
              )}
            </button>
          </div>
        ) : null}

        {currentUser.role === 'admin' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Pemasukan Bulan Ini</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">
                Rp {monthlyIncome.toLocaleString('id-ID')}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Total pembayaran berstatus Lunas periode {currentMonthLabel}
              </p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Kamar Terisi</p>
              <p className="text-2xl font-bold text-slate-800 mt-1">
                {occupiedRoomCount}
                <span className="text-base font-medium text-slate-400"> / {rooms.length}</span>
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {Math.max(rooms.length - occupiedRoomCount, 0)} kamar masih kosong
              </p>
            </div>
          </div>
        )}

        {currentUser.role !== 'admin' && (
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <p className="text-xs text-slate-500">Kamar Anda Saat Ini</p>
              <h2 className="text-xl font-bold text-emerald-700">{myRoom?.room_number || '-'}</h2>
              <p className="text-sm text-slate-600">
                Sewa: <strong>Rp {Number(myRoom?.price || 0).toLocaleString('id-ID')}</strong>/bln • Jatuh Tempo:{' '}
                <strong>Setiap Tanggal {myRoom?.due_day || 10}</strong>
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setActiveTab('announcements')}
                className={`px-4 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
                  activeTab === 'announcements' ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                <span>Papan Pengumuman</span>
                {autoReminderCount > 0 && (
                  <span className="bg-red-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full">
                    {autoReminderCount}
                  </span>
                )}
              </button>
              <button
                onClick={() => setActiveTab('payments')}
                className={`px-4 py-2 rounded-lg text-xs font-medium ${
                  activeTab === 'payments' ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-700'
                }`}
              >
                Upload Bukti TF & Tagihan
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <p className="text-center py-12 text-slate-500">Memuat data...</p>
        ) : (
          <>
            {/* TAB ADMIN: 10 KAMAR */}
            {currentUser.role === 'admin' && activeTab === 'rooms' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
                {rooms.map((room) => (
                  <div key={room.id} className="rounded-xl border border-slate-200 p-4 shadow-sm bg-white flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-bold text-lg">{room.room_number}</span>
                        <span
                          className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                            room.status === 'terisi' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {room.status}
                        </span>
                      </div>
                      <p className="text-sm text-slate-500">Rp {Number(room.price).toLocaleString('id-ID')}/bln</p>
                      <p className="text-xs text-emerald-700 font-medium mb-3">Jatuh tempo: Tgl {room.due_day || 10}</p>
                      {room.status === 'terisi' ? (
                        <div className="text-sm bg-slate-50 p-2.5 rounded-lg mb-3">
                          <p className="font-semibold text-slate-700">{room.tenant_name}</p>
                          <p className="text-slate-500 text-xs">{room.tenant_phone || '-'}</p>
                        </div>
                      ) : (
                        <div className="text-xs text-slate-400 italic py-3 mb-3">Kamar kosong</div>
                      )}
                    </div>
                    <button
                      onClick={() => handleEditRoom(room)}
                      className="w-full py-1.5 text-xs font-medium bg-slate-800 text-white rounded-lg hover:bg-slate-700"
                    >
                      Atur Harga & Jatuh Tempo
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* TAB ADMIN: KODE UNDANGAN & HAPUS AKUN */}
            {currentUser.role === 'admin' && activeTab === 'invites' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
                  <h3 className="font-bold text-base">Buat Kode Registrasi Penghuni Baru</h3>
                  <form onSubmit={handleGenerateInvite} className="flex gap-2">
                    <select
                      value={inviteRoomId}
                      onChange={(e) => setInviteRoomId(e.target.value)}
                      className="flex-1 border rounded-lg px-3 py-2 text-sm"
                      required
                    >
                      <option value="">-- Pilih Kamar Kosong --</option>
                      {rooms
                        .filter((r) => r.status === 'kosong')
                        .map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.room_number}
                          </option>
                        ))}
                    </select>
                    <button type="submit" className="bg-emerald-700 text-white px-4 py-2 rounded-lg text-sm font-medium">
                      + Buat Kode
                    </button>
                  </form>

                  <div className="divide-y border rounded-lg">
                    {inviteCodes.length === 0 ? (
                      <p className="p-4 text-xs text-slate-400 text-center">Belum ada kode undangan.</p>
                    ) : (
                      inviteCodes.map((ic) => (
                        <div key={ic.id} className="p-3 flex items-center justify-between text-sm">
                          <div>
                            <span className="font-mono font-bold text-emerald-700">{ic.code}</span>
                            <p className="text-xs text-slate-500">Untuk {ic.rooms?.room_number}</p>
                          </div>
                          <span
                            className={`text-xs px-2 py-0.5 rounded-full ${
                              ic.is_used ? 'bg-slate-100 text-slate-500' : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {ic.is_used ? 'Sudah Dipakai' : 'Aktif'}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4">
                  <h3 className="font-bold text-base">Daftar Akun Penghuni Aktif</h3>
                  <div className="divide-y border rounded-lg">
                    {tenants.length === 0 ? (
                      <p className="p-4 text-xs text-slate-400 text-center">Belum ada akun penghuni.</p>
                    ) : (
                      tenants.map((t) => {
                        const tRoom = rooms.find((r) => r.id === t.room_id);
                        return (
                          <div key={t.id} className="p-3 flex items-center justify-between text-sm">
                            <div>
                              <p className="font-semibold">{t.full_name}</p>
                              <p className="text-xs text-slate-500">
                                {tRoom?.room_number || 'Tanpa Kamar'} • {t.email}
                              </p>
                            </div>
                            <button
                              onClick={() => handleRemoveTenant(t)}
                              className="bg-red-50 text-red-600 border border-red-200 px-3 py-1 rounded-lg text-xs font-medium hover:bg-red-100"
                            >
                              Hapus Akun (Keluar)
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* TAB PEMBAYARAN */}
            {activeTab === 'payments' && (
              <div className="space-y-6">
                <form
                  onSubmit={handleAddPayment}
                  className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm grid grid-cols-1 md:grid-cols-5 gap-4 items-end"
                >
                  {currentUser.role === 'admin' && (
                    <div>
                      <label className="block text-xs font-medium mb-1">Pilih Kamar</label>
                      <select
                        value={selectedRoomId}
                        onChange={(e) => setSelectedRoomId(e.target.value)}
                        className="w-full border rounded-lg px-3 py-2 text-sm"
                        required
                      >
                        <option value="">-- Kamar --</option>
                        {rooms.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.room_number} {r.tenant_name ? `(${r.tenant_name})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium mb-1">Periode Bulan</label>
                    <input
                      type="text"
                      value={monthYear}
                      onChange={(e) => setMonthYear(e.target.value)}
                      className="w-full border rounded-lg px-3 py-2 text-sm"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Nominal Transfer (Rp)</label>
                    <input
                      type="number"
                      value={payAmount}
                      onChange={(e) => setPayAmount(Number(e.target.value))}
                      className="w-full border rounded-lg px-3 py-2 text-sm"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Foto Bukti Transfer</label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                      className="w-full border rounded-lg px-2 py-1.5 text-xs bg-slate-50"
                      required={currentUser.role === 'penghuni'}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={uploading}
                    className="bg-emerald-700 text-white py-2 px-4 rounded-lg text-sm font-medium hover:bg-emerald-800"
                  >
                    {uploading ? 'Mengunggah...' : 'Kirim Bukti TF'}
                  </button>
                </form>

                <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-100 text-slate-600 text-xs uppercase">
                      <tr>
                        <th className="px-4 py-3">Kamar</th>
                        <th className="px-4 py-3">Periode</th>
                        <th className="px-4 py-3">Nominal</th>
                        <th className="px-4 py-3">Bukti TF</th>
                        <th className="px-4 py-3">Status</th>
                        {currentUser.role === 'admin' && <th className="px-4 py-3 text-right">Aksi Admin</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {visiblePayments.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="text-center py-8 text-slate-400">
                            Belum ada riwayat pembayaran.
                          </td>
                        </tr>
                      ) : (
                        visiblePayments.map((p) => (
                          <tr key={p.id}>
                            <td className="px-4 py-3 font-medium">
                              {p.rooms?.room_number} {p.rooms?.tenant_name ? `(${p.rooms.tenant_name})` : ''}
                            </td>
                            <td className="px-4 py-3">{p.month_year}</td>
                            <td className="px-4 py-3">Rp {Number(p.amount).toLocaleString('id-ID')}</td>
                            <td className="px-4 py-3">
                              {p.proof_url ? (
                                <a href={p.proof_url} target="_blank" rel="noopener noreferrer" className="text-blue-600 underline text-xs font-medium">
                                  Lihat Foto TF
                                </a>
                              ) : (
                                '-'
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                                  p.status === 'Lunas' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {p.status}
                              </span>
                            </td>
                            {currentUser.role === 'admin' && (
                              <td className="px-4 py-3 text-right">
                                {p.status !== 'Lunas' && (
                                  <button
                                    onClick={() => handleVerifyPayment(p.id)}
                                    className="bg-emerald-600 text-white px-3 py-1 rounded-md text-xs font-medium hover:bg-emerald-700"
                                  >
                                    ✓ Verifikasi Lunas
                                  </button>
                                )}
                              </td>
                            )}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB PAPAN PENGUMUMAN (UMUM + PENGINGAT KHUSUS KAMAR JATUH TEMPO) */}
            {activeTab === 'announcements' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {currentUser.role === 'admin' && (
                  <form onSubmit={handleAddAnnouncement} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-4 h-fit">
                    <h3 className="font-bold text-base">Buat Pengumuman</h3>
                    <div>
                      <label className="block text-xs font-medium mb-1">Tujuan Pengumuman</label>
                      <select
                        value={annTargetRoom}
                        onChange={(e) => setAnnTargetRoom(e.target.value)}
                        className="w-full border rounded-lg px-3 py-2 text-sm"
                      >
                        <option value="">Semua Penghuni (Umum)</option>
                        {rooms.map((r) => (
                          <option key={r.id} value={r.id}>
                            Khusus {r.room_number} {r.tenant_name ? `(${r.tenant_name})` : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Judul</label>
                      <input
                        type="text"
                        value={annTitle}
                        onChange={(e) => setAnnTitle(e.target.value)}
                        placeholder="Judul pengumuman"
                        className="w-full border rounded-lg px-3 py-2 text-sm"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1">Isi Pengumuman</label>
                      <textarea
                        rows={4}
                        value={annContent}
                        onChange={(e) => setAnnContent(e.target.value)}
                        placeholder="Tulis informasi untuk penghuni..."
                        className="w-full border rounded-lg px-3 py-2 text-sm"
                        required
                      />
                    </div>
                    <button type="submit" className="w-full bg-emerald-700 text-white py-2 rounded-lg text-sm font-medium hover:bg-emerald-800">
                      Terbitkan
                    </button>
                  </form>
                )}

                <div className={currentUser.role === 'admin' ? 'md:col-span-2 space-y-4' : 'md:col-span-3 space-y-4'}>
                  {visibleAnnouncements.length === 0 ? (
                    <div className="bg-white p-8 rounded-xl border text-center text-slate-400 text-sm">
                      Belum ada pengumuman untuk Anda saat ini.
                    </div>
                  ) : (
                    visibleAnnouncements.map((ann) => {
                      const targetRoomObj = rooms.find((r) => r.id === ann.target_room_id);
                      return (
                        <div
                          key={ann.id}
                          className={`p-5 rounded-xl border shadow-sm flex flex-col sm:flex-row justify-between gap-4 ${
                            ann.is_auto_reminder
                              ? ann.reminder_badge === 'PENGINGAT H-1'
                                ? 'bg-amber-50/70 border-amber-300'
                                : 'bg-red-50/70 border-red-300'
                              : 'bg-white border-slate-200'
                          }`}
                        >
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              {ann.is_auto_reminder ? (
                                <span
                                  className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                                    ann.reminder_badge === 'PENGINGAT H-1'
                                      ? 'bg-amber-200 text-amber-900'
                                      : 'bg-red-200 text-red-900'
                                  }`}
                                >
                                  {ann.reminder_badge} • OTOMATIS
                                </span>
                              ) : (
                                <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                  {targetRoomObj ? `Khusus ${targetRoomObj.room_number}` : 'Semua Penghuni'}
                                </span>
                              )}
                              <span className="text-xs text-slate-400">
                                {new Date(ann.created_at).toLocaleDateString('id-ID', {
                                  day: 'numeric',
                                  month: 'long',
                                  year: 'numeric',
                                })}
                              </span>
                            </div>

                            <h4 className="font-bold text-base text-slate-800">{ann.title}</h4>
                            <p className="text-sm text-slate-700 whitespace-pre-line">{ann.content}</p>

                            {ann.is_auto_reminder && currentUser.role === 'penghuni' && (
                              <div className="pt-2">
                                <button
                                  onClick={() => setActiveTab('payments')}
                                  className="bg-emerald-700 text-white px-3.5 py-1.5 rounded-lg text-xs font-medium hover:bg-emerald-800"
                                >
                                  Upload Bukti Transfer Sekarang
                                </button>
                              </div>
                            )}
                          </div>

                          {currentUser.role === 'admin' && !ann.is_auto_reminder && (
                            <button
                              onClick={() => handleDeleteAnnouncement(ann.id)}
                              className="text-xs text-red-500 hover:underline shrink-0 self-start"
                            >
                              Hapus
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {/* Modal Edit Kamar & Jatuh Tempo (Admin) */}
        {editingRoom && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
            <form onSubmit={handleSaveRoom} className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl space-y-4">
              <h2 className="text-lg font-bold">Pengaturan {editingRoom.room_number}</h2>
              <div>
                <label className="block text-xs font-medium mb-1">Status Kamar</label>
                <select value={roomStatus} onChange={(e) => setRoomStatus(e.target.value)} className="w-full border rounded-lg px-3 py-2 text-sm">
                  <option value="kosong">Kosong</option>
                  <option value="terisi">Terisi</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Harga Sewa / Bulan (Rp)</label>
                <input
                  type="number"
                  value={roomPrice}
                  onChange={(e) => setRoomPrice(Number(e.target.value))}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Tanggal Jatuh Tempo Bulanan (1 - 31)</label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={roomDueDay}
                  onChange={(e) => setRoomDueDay(Number(e.target.value))}
                  className="w-full border rounded-lg px-3 py-2 text-sm"
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditingRoom(null)} className="px-4 py-2 text-sm text-slate-600">
                  Batal
                </button>
                <button type="submit" className="px-4 py-2 text-sm bg-emerald-700 text-white rounded-lg">
                  Simpan
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}