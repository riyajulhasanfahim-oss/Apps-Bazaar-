import { useRef, useState } from 'react';
import {
  Eye,
  ImagePlus,
  Loader2,
  Pause,
  Pencil,
  Play,
  PlaySquare,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { AdminMetricCard } from '../../components/admin/AdminMetricCard';
import { DataTableToolbar } from '../../components/admin/DataTableToolbar';
import { TableSkeleton } from '../../components/admin/TableSkeleton';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { EmptyState } from '../../components/common/EmptyState';
import { Modal } from '../../components/common/Modal';
import { StatusLabel } from '../../components/common/StatusLabel';
import { useAdminAuth } from '../../hooks/useAdminAuth';
import { useAdminData } from '../../hooks/useAdminData';
import { useToast } from '../../hooks/useToast';
import { adminService } from '../../services/adminService';
import type { AdCampaign } from '../../types';
import { formatTaka } from '../../utils/format';

interface AdFormState {
  title: string;
  advertiser: string;
  category: AdCampaign['category'];
  description: string;
  durationSec: string;
  reward: string;
  dailyLimit: string;
  maxViews: string;
  status: AdCampaign['status'];
  accentColor: string;
  imageUrl: string;
  adProvider: NonNullable<AdCampaign['adProvider']>;
  adUnitId: string;
}

const AD_PROVIDER_LABELS: Record<NonNullable<AdCampaign['adProvider']>, string> = {
  google_admob: 'Google AdMob SSV',
  unity_ads: 'Unity Ads SSV',
  applovin: 'AppLovin MAX SSV',
  custom_ssv: 'Custom SSV Provider',
};

const CATEGORY_BN: Record<AdCampaign['category'], string> = {
  video: 'ভিডিও',
  brand: 'ব্র্যান্ড',
  app: 'অ্যাপ',
  promo: 'প্রোমো',
};

const EMPTY_FORM: AdFormState = {
  title: '',
  advertiser: '',
  category: 'video',
  description: '',
  durationSec: '30',
  reward: '2.5',
  dailyLimit: '10',
  maxViews: '10000',
  status: 'active',
  accentColor: '#E60073',
  imageUrl: '',
  adProvider: 'google_admob',
  adUnitId: '',
};

export function AdminAdsPage() {
  const { admin } = useAdminAuth();
  const { loading, ads } = useAdminData();
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingAd, setEditingAd] = useState<AdCampaign | null>(null);
  const [form, setForm] = useState<AdFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdCampaign | null>(null);

  const filtered = ads.filter((ad) => {
    const matchStatus = statusFilter === 'all' || ad.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchSearch =
      !q ||
      ad.title.toLowerCase().includes(q) ||
      ad.advertiser.toLowerCase().includes(q) ||
      ad.id.toLowerCase().includes(q);
    return matchStatus && matchSearch;
  });

  const openCreateModal = () => {
    setEditingAd(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (ad: AdCampaign) => {
    setEditingAd(ad);
    setForm({
      title: ad.title,
      advertiser: ad.advertiser,
      category: ad.category,
      description: ad.description,
      durationSec: String(ad.durationSec),
      reward: String(ad.reward),
      dailyLimit: String(ad.dailyLimit ?? ad.dailyRemaining ?? 10),
      maxViews: String(ad.maxViews),
      status: ad.status,
      accentColor: ad.accentColor || '#E60073',
      imageUrl: ad.imageUrl ?? '',
      adProvider: ad.adProvider ?? 'google_admob',
      adUnitId: ad.adUnitId ?? '',
    });
    setModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const url = await adminService.uploadAdImage(editingAd?.id || `ad_${Date.now()}`, file);
      setForm((prev) => ({ ...prev, imageUrl: url }));
      showToast({
        title: 'বিজ্ঞাপনের ছবি আপলোড সম্পন্ন',
        description: 'Firebase Storage-এ নিরাপদে সংরক্ষিত হয়েছে।',
        variant: 'success',
      });
    } catch (err) {
      showToast({
        title: 'ছবি আপলোড ব্যর্থ হয়েছে',
        description: err instanceof Error ? err.message : 'Firebase Storage যাচাই করুন।',
        variant: 'error',
      });
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!admin) return;
    if (form.title.trim().length < 2 || form.advertiser.trim().length < 2) {
      showToast({
        title: 'শিরোনাম ও বিজ্ঞাপনদাতার নাম কমপক্ষে ২ অক্ষরের হতে হবে',
        variant: 'warning',
      });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        titleEn: form.title.trim(),
        advertiser: form.advertiser.trim(),
        category: form.category,
        description: form.description.trim() || 'বিজ্ঞাপনটি সম্পূর্ণ দেখে রিওয়ার্ড অর্জন করুন।',
        durationSec: Number(form.durationSec) || 30,
        reward: Number(form.reward) || 0,
        dailyLimit: Number(form.dailyLimit) || 10,
        maxViews: Number(form.maxViews) || 10000,
        status: form.status,
        accentColor: form.accentColor || '#E60073',
        imageUrl: form.imageUrl.trim() || undefined,
        adProvider: form.adProvider,
        adUnitId: form.adUnitId.trim() || undefined,
      };

      if (editingAd) {
        await adminService.updateAdvertisement(
          { uid: admin.uid, email: admin.email },
          editingAd.id,
          payload
        );
        showToast({ title: 'বিজ্ঞাপন Firestore-এ আপডেট হয়েছে', variant: 'success' });
      } else {
        await adminService.createAdvertisement({ uid: admin.uid, email: admin.email }, payload);
        showToast({ title: 'নতুন বিজ্ঞাপন প্রকাশিত হয়েছে', variant: 'success' });
      }
      setModalOpen(false);
      setEditingAd(null);
      setForm(EMPTY_FORM);
    } catch (err) {
      showToast({
        title: 'বিজ্ঞাপন সংরক্ষণ ব্যর্থ হয়েছে',
        description: err instanceof Error ? err.message : 'Firestore অনুমতি যাচাই করুন।',
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (ad: AdCampaign) => {
    if (!admin) return;
    setBusyId(ad.id);
    try {
      const next = await adminService.toggleAdvertisementStatus(
        { uid: admin.uid, email: admin.email },
        ad.id,
        ad.status,
        ad.title
      );
      showToast({
        title: next === 'active' ? 'বিজ্ঞাপন সক্রিয় করা হয়েছে' : 'বিজ্ঞাপন বিরতিতে রাখা হয়েছে',
        description: ad.title,
        variant: 'info',
      });
    } catch (err) {
      showToast({
        title: 'অবস্থা পরিবর্তন করা যায়নি',
        description: err instanceof Error ? err.message : 'আবার চেষ্টা করুন।',
        variant: 'error',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || !admin) return;
    setBusyId(deleteTarget.id);
    try {
      await adminService.deleteAdvertisement(
        { uid: admin.uid, email: admin.email },
        deleteTarget.id,
        deleteTarget.title
      );
      showToast({ title: 'বিজ্ঞাপন Firestore থেকে মুছে ফেলা হয়েছে', variant: 'warning' });
      setDeleteTarget(null);
    } catch (err) {
      showToast({
        title: 'বিজ্ঞাপন মোছা ব্যর্থ হয়েছে',
        description: err instanceof Error ? err.message : 'আবার চেষ্টা করুন।',
        variant: 'error',
      });
    } finally {
      setBusyId(null);
    }
  };

  const totalViews = ads.reduce((s, a) => s + a.viewsCount, 0);

  return (
    <div className="space-y-5">
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <AdminMetricCard
          label="মোট বিজ্ঞাপন"
          value={String(ads.length)}
          icon={<PlaySquare className="w-5 h-5" />}
          accentTone="pink"
          loading={loading}
        />
        <AdminMetricCard
          label="সক্রিয় ক্যাম্পেইন"
          value={String(ads.filter((a) => a.status === 'active').length)}
          icon={<Play className="w-5 h-5" />}
          accentTone="emerald"
          loading={loading}
        />
        <AdminMetricCard
          label="মোট বিজ্ঞাপন ভিউ"
          value={totalViews.toLocaleString('en-US')}
          icon={<Eye className="w-5 h-5" />}
          accentTone="blue"
          loading={loading}
        />
      </section>

      <DataTableToolbar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="বিজ্ঞাপনের শিরোনাম, ব্র্যান্ড বা আইডি দিয়ে খুঁজুন..."
        activeFilter={statusFilter}
        onFilterChange={setStatusFilter}
        filters={[
          { value: 'all', label: 'সব' },
          { value: 'active', label: 'সক্রিয়' },
          { value: 'paused', label: 'বিরতিতে' },
        ]}
        rightSlot={
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[40px] px-4 rounded-xl brand-gradient hover:brightness-105 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>নতুন বিজ্ঞাপন যোগ করুন</span>
          </button>
        }
      />

      {loading ? (
        <TableSkeleton rows={5} cols={7} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="কোনো বিজ্ঞাপন পাওয়া যায়নি"
          description={
            ads.length === 0
              ? 'ইউজার প্যানেলে প্রদর্শনের জন্য আপনার প্রথম বিজ্ঞাপন ক্যাম্পেইন প্রকাশ করুন।'
              : 'সার্চ বা ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন।'
          }
          action={
            ads.length === 0 ? (
              <button
                type="button"
                onClick={openCreateModal}
                className="min-h-[44px] px-5 rounded-xl brand-gradient text-white text-xs font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>প্রথম বিজ্ঞাপন যুক্ত করুন</span>
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="bg-white border border-[#F0D6E4] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[880px]">
              <thead>
                <tr className="bg-[#FDF7FA] border-b border-[#F4DCE8] text-xs font-semibold text-[#6E5966]">
                  <th className="py-3 px-5">বিজ্ঞাপন</th>
                  <th className="py-3 px-4">ক্যাটাগরি</th>
                  <th className="py-3 px-4 text-right">সময়কাল</th>
                  <th className="py-3 px-4 text-right">রিওয়ার্ড</th>
                  <th className="py-3 px-4 text-right">দৈনিক সীমা</th>
                  <th className="py-3 px-4 text-right">ভিউ / সর্বোচ্চ</th>
                  <th className="py-3 px-4">অবস্থা</th>
                  <th className="py-3 px-5 text-right">কার্যক্রম</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F6E3ED] text-sm">
                {filtered.map((ad) => (
                  <tr key={ad.id} className="hover:bg-[#FFF9FC]">
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        {ad.imageUrl ? (
                          <img
                            src={ad.imageUrl}
                            alt={ad.title}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            className="w-12 h-9 rounded-lg object-cover border border-[#F0D6E4] shrink-0"
                          />
                        ) : (
                          <div
                            className="w-12 h-9 rounded-lg flex items-center justify-center text-white shrink-0"
                            style={{ backgroundColor: ad.accentColor || '#E60073' }}
                          >
                            <Play className="w-4 h-4 fill-current" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-[#1D1219] truncate max-w-[220px]">
                            {ad.title}
                          </p>
                          <p className="text-xs text-[#7D6874] truncate max-w-[220px]">
                            {ad.advertiser} · <span className="font-mono">{ad.id.slice(0, 10)}</span>
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#665560]">
                      <p className="font-semibold text-[#3C2B35]">
                        {CATEGORY_BN[ad.category] ?? ad.category}
                      </p>
                      <p className="text-[11px] text-[#8A7582]">
                        {AD_PROVIDER_LABELS[ad.adProvider || 'google_admob']}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-[#523E49]">
                      {ad.durationSec} সে.
                    </td>
                    <td className="py-3.5 px-4 text-right font-bold tabular-nums text-emerald-700">
                      {formatTaka(ad.reward)}
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-xs text-[#523E49]">
                      {ad.dailyLimit ?? ad.dailyRemaining}/দিন
                    </td>
                    <td className="py-3.5 px-4 text-right tabular-nums text-xs text-[#523E49]">
                      {ad.viewsCount.toLocaleString('en-US')} / {ad.maxViews.toLocaleString('en-US')}
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusLabel status={ad.status} />
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(ad)}
                          className="p-1.5 rounded-lg border border-[#EAD0DE] text-[#54414C] hover:border-[#E60073] hover:text-[#E60073]"
                          aria-label={`${ad.title} সম্পাদনা`}
                          title="সম্পাদনা"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === ad.id}
                          onClick={() => handleToggleStatus(ad)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#EAD0DE] text-xs font-semibold text-[#54414C] hover:border-[#E60073] hover:text-[#E60073] inline-flex items-center gap-1 disabled:opacity-50 whitespace-nowrap"
                        >
                          {busyId === ad.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : ad.status === 'active' ? (
                            <>
                              <Pause className="w-3.5 h-3.5" />
                              <span>বিরতি</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5" />
                              <span>চালু</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(ad)}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                          aria-label={`${ad.title} মুছুন`}
                          title="মুছুন"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Advertisement Modal */}
      <Modal
        open={modalOpen}
        onClose={() => !saving && setModalOpen(false)}
        title={editingAd ? 'বিজ্ঞাপন সম্পাদনা করুন' : 'নতুন বিজ্ঞাপন তৈরি করুন'}
        subtitle={
          editingAd
            ? `Firestore ডকুমেন্ট: ${editingAd.id}`
            : 'সরাসরি Cloud Firestore advertisements সংগ্রহে সংরক্ষিত হবে'
        }
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Image Upload & Preview */}
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-[#523E49]">
              বিজ্ঞাপনের ব্যানার ছবি
            </label>
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
              {form.imageUrl ? (
                <div className="relative w-32 h-20 rounded-xl overflow-hidden border border-[#EAD0DE] shrink-0">
                  <img
                    src={form.imageUrl}
                    alt="বিজ্ঞাপন প্রিভিউ"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setForm((p) => ({ ...p, imageUrl: '' }))}
                    className="absolute top-1 right-1 w-6 h-6 rounded-full bg-black/65 text-white flex items-center justify-center"
                    aria-label="ছবি সরান"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="w-32 h-20 rounded-xl border border-dashed border-[#DFB8CD] bg-[#FDF7FA] flex items-center justify-center text-xs text-[#8A7582] shrink-0">
                  ছবি নেই
                </div>
              )}

              <div className="flex-1 w-full space-y-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={handleImageUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={uploadingImage}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[38px] px-3.5 rounded-xl border border-[#EAD0DE] bg-white hover:border-[#E60073] hover:text-[#E60073] text-xs font-semibold text-[#54414C] inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  {uploadingImage ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ImagePlus className="w-3.5 h-3.5" />
                  )}
                  <span>{uploadingImage ? 'Storage-এ আপলোড হচ্ছে...' : 'ছবি আপলোড করুন'}</span>
                </button>
                <input
                  type="url"
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  placeholder="অথবা নিরাপদ HTTPS ছবির লিংক দিন..."
                  className="w-full h-9 px-3 rounded-lg border border-[#EAD0DE] text-xs focus:outline-none focus:border-[#E60073]"
                />
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="ad-title" className="block text-xs font-semibold text-[#523E49]">
              বিজ্ঞাপনের শিরোনাম
            </label>
            <input
              id="ad-title"
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="যেমন: ডিজিটাল ওয়ালেট প্রোমো ভিডিও"
              className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] text-sm focus:outline-none focus:border-[#E60073]"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="ad-desc" className="block text-xs font-semibold text-[#523E49]">
              বিবরণ
            </label>
            <textarea
              id="ad-desc"
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="ব্যবহারকারীদের দেখানোর জন্য সংক্ষিপ্ত বিবরণ..."
              className="w-full p-3 rounded-xl border border-[#EAD0DE] text-sm focus:outline-none focus:border-[#E60073]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="ad-adv" className="block text-xs font-semibold text-[#523E49]">
                বিজ্ঞাপনদাতার নাম
              </label>
              <input
                id="ad-adv"
                type="text"
                required
                value={form.advertiser}
                onChange={(e) => setForm({ ...form, advertiser: e.target.value })}
                placeholder="ব্র্যান্ডের নাম"
                className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] text-sm focus:outline-none focus:border-[#E60073]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="ad-cat" className="block text-xs font-semibold text-[#523E49]">
                ক্যাটাগরি
              </label>
              <select
                id="ad-cat"
                value={form.category}
                onChange={(e) =>
                  setForm({ ...form, category: e.target.value as AdCampaign['category'] })
                }
                className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] text-sm focus:outline-none focus:border-[#E60073]"
              >
                <option value="video">ভিডিও</option>
                <option value="brand">ব্র্যান্ড</option>
                <option value="app">অ্যাপ</option>
                <option value="promo">প্রোমো</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="space-y-1">
              <label htmlFor="ad-rew" className="block text-xs font-semibold text-[#523E49]">
                রিওয়ার্ড (৳)
              </label>
              <input
                id="ad-rew"
                type="number"
                min="0"
                max="1000"
                step="0.5"
                required
                value={form.reward}
                onChange={(e) => setForm({ ...form, reward: e.target.value })}
                className="w-full h-11 px-3 rounded-xl border border-[#EAD0DE] text-sm tabular-nums focus:outline-none focus:border-[#E60073]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="ad-dur" className="block text-xs font-semibold text-[#523E49]">
                সময়কাল (সে.)
              </label>
              <input
                id="ad-dur"
                type="number"
                min="5"
                max="600"
                required
                value={form.durationSec}
                onChange={(e) => setForm({ ...form, durationSec: e.target.value })}
                className="w-full h-11 px-3 rounded-xl border border-[#EAD0DE] text-sm tabular-nums focus:outline-none focus:border-[#E60073]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="ad-daily" className="block text-xs font-semibold text-[#523E49]">
                দৈনিক সীমা
              </label>
              <input
                id="ad-daily"
                type="number"
                min="1"
                max="1000"
                required
                value={form.dailyLimit}
                onChange={(e) => setForm({ ...form, dailyLimit: e.target.value })}
                className="w-full h-11 px-3 rounded-xl border border-[#EAD0DE] text-sm tabular-nums focus:outline-none focus:border-[#E60073]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="ad-cap" className="block text-xs font-semibold text-[#523E49]">
                সর্বোচ্চ ভিউ
              </label>
              <input
                id="ad-cap"
                type="number"
                min="1"
                required
                value={form.maxViews}
                onChange={(e) => setForm({ ...form, maxViews: e.target.value })}
                className="w-full h-11 px-3 rounded-xl border border-[#EAD0DE] text-sm tabular-nums focus:outline-none focus:border-[#E60073]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="ad-provider" className="block text-xs font-semibold text-[#523E49]">
                রিওয়ার্ডেড অ্যাড SSV প্রোভাইডার
              </label>
              <select
                id="ad-provider"
                value={form.adProvider}
                onChange={(e) =>
                  setForm({
                    ...form,
                    adProvider: e.target.value as NonNullable<AdCampaign['adProvider']>,
                  })
                }
                className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] text-sm focus:outline-none focus:border-[#E60073]"
              >
                <option value="google_admob">Google AdMob SSV</option>
                <option value="unity_ads">Unity Ads SSV</option>
                <option value="applovin">AppLovin MAX SSV</option>
                <option value="custom_ssv">Custom SSV Provider</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="ad-unit" className="block text-xs font-semibold text-[#523E49]">
                প্রোভাইডার Ad Unit ID (ঐচ্ছিক)
              </label>
              <input
                id="ad-unit"
                type="text"
                value={form.adUnitId}
                onChange={(e) => setForm({ ...form, adUnitId: e.target.value })}
                placeholder="যেমন: ca-app-pub-xxxx/yyyy"
                className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] font-mono text-xs focus:outline-none focus:border-[#E60073]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="ad-status" className="block text-xs font-semibold text-[#523E49]">
                অবস্থা
              </label>
              <select
                id="ad-status"
                value={form.status}
                onChange={(e) =>
                  setForm({ ...form, status: e.target.value as AdCampaign['status'] })
                }
                className="w-full h-11 px-3.5 rounded-xl border border-[#EAD0DE] text-sm focus:outline-none focus:border-[#E60073]"
              >
                <option value="active">সক্রিয়</option>
                <option value="paused">বিরতিতে</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="ad-color" className="block text-xs font-semibold text-[#523E49]">
                অ্যাক্সেন্ট রঙ
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="ad-color"
                  type="color"
                  value={form.accentColor}
                  onChange={(e) => setForm({ ...form, accentColor: e.target.value })}
                  className="h-11 w-12 rounded-xl border border-[#EAD0DE] p-1 cursor-pointer"
                />
                <input
                  type="text"
                  value={form.accentColor}
                  onChange={(e) => setForm({ ...form, accentColor: e.target.value })}
                  className="flex-1 h-11 px-3 rounded-xl border border-[#EAD0DE] font-mono text-xs"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[#F4DCE8]">
            <button
              type="button"
              disabled={saving}
              onClick={() => setModalOpen(false)}
              className="min-h-[42px] px-4 rounded-xl border border-[#EAD0DE] text-xs font-semibold text-[#54414C]"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={saving || uploadingImage}
              className="min-h-[42px] px-5 rounded-xl brand-gradient text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{editingAd ? 'পরিবর্তন সংরক্ষণ করুন' : 'বিজ্ঞাপন প্রকাশ করুন'}</span>
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={Boolean(deleteTarget && busyId === deleteTarget.id)}
        tone="danger"
        title={`"${deleteTarget?.title ?? ''}" মুছে ফেলবেন?`}
        description="এটি Firestore থেকে বিজ্ঞাপনটি স্থায়ীভাবে মুছে ফেলবে। পূর্বের সম্পন্ন রেকর্ড ও লেনদেন সংরক্ষিত থাকবে।"
        confirmLabel="বিজ্ঞাপন মুছুন"
      />
    </div>
  );
}
