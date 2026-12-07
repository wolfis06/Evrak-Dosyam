import {
  Check,
  ExternalLink,
  FolderOpen,
  Link2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {useState} from 'react';
import type {FormEvent} from 'react';
import {api} from '../api/client.ts';
import archivalFoldersImg from '../assets/images/archival_art_folders_1796652656105.jpg';
import type {LinksConfig} from '../types.ts';

interface SharesArchiveViewProps {
  links: LinksConfig;
  onLinksUpdated: (next: LinksConfig) => void;
}

export function SharesArchiveView({links, onLinksUpdated}: SharesArchiveViewProps) {
  const [aiTitle, setAiTitle] = useState(links.aiSharesTitle);
  const [aiUrl, setAiUrl] = useState(links.aiSharesUrl);
  const [archiveTitle, setArchiveTitle] = useState(links.imageArchiveTitle);
  const [archiveUrl, setArchiveUrl] = useState(links.imageArchiveUrl);
  const [savingMain, setSavingMain] = useState(false);

  const [resTitle, setResTitle] = useState('');
  const [resUrl, setResUrl] = useState('');
  const [resCat, setResCat] = useState<'ai' | 'archive' | 'literature'>('literature');
  const [resDesc, setResDesc] = useState('');
  const [addingRes, setAddingRes] = useState(false);

  const [statusMsg, setStatusMsg] = useState<{type: 'ok' | 'err'; text: string} | null>(null);
  const [archiveImgFailed, setArchiveImgFailed] = useState(false);

  const handleSavePrimaryLinks = async (e: FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setSavingMain(true);
    try {
      const res = await api.updateLinks({
        aiSharesTitle: aiTitle.trim() || 'Yapay Zeka Paylaşımlarım',
        aiSharesUrl: aiUrl.trim(),
        imageArchiveTitle: archiveTitle.trim() || 'Oluşturulan Resimler Arşivi',
        imageArchiveUrl: archiveUrl.trim(),
      });
      onLinksUpdated(res.links);
      setStatusMsg({type: 'ok', text: 'Ana bağlantılar başarıyla güncellendi.'});
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Bağlantılar kaydedilemedi.',
      });
    } finally {
      setSavingMain(false);
    }
  };

  const handleAddResource = async (e: FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setAddingRes(true);
    try {
      const res = await api.addResource({
        title: resTitle.trim(),
        url: resUrl.trim(),
        category: resCat,
        description: resDesc.trim(),
      });
      onLinksUpdated(res.links);
      setResTitle('');
      setResUrl('');
      setResDesc('');
      setStatusMsg({type: 'ok', text: 'Ek kaynak bağlantısı eklendi.'});
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Kaynak eklenemedi.',
      });
    } finally {
      setAddingRes(false);
    }
  };

  const handleDeleteResource = async (id: string) => {
    try {
      const res = await api.deleteResource(id);
      onLinksUpdated(res.links);
    } catch (err) {
      setStatusMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Kaynak silinemedi.',
      });
    }
  };

  const categoryLabel = (cat: 'ai' | 'archive' | 'literature') => {
    if (cat === 'ai') return 'Yapay Zeka';
    if (cat === 'archive') return 'Görsel Arşiv';
    return 'Edebiyat Kaynağı';
  };

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <section className="rounded-xl border border-[#E7E2D8] bg-white p-6">
        <p className="text-xs font-semibold tracking-widest text-[#1E3A5F]">
          DİJİTAL PAYLAŞIM VE ARŞİV PORTALI
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-[#1C1917]">
          Yapay Zeka Paylaşımlarım ve Görsel Arşiv
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#57534E]">
          Sık kullandığınız yapay zeka paylaşım bağlantısını ve oluşturduğunuz resimlerin bulunduğu
          klasör linkini buradan yönetebilir, tek tıkla yeni sekmede açabilirsiniz.
        </p>
      </section>

      {statusMsg && (
        <div
          role="status"
          className={`rounded-lg border px-4 py-3 text-sm font-medium ${
            statusMsg.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Primary Two Portals + Configuration Form */}
      <form onSubmit={handleSavePrimaryLinks} className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* AI Shares Card */}
        <section className="flex flex-col justify-between rounded-xl border border-[#E7E2D8] bg-white p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[#854D0E]">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>YAPAY ZEKA PAYLAŞIMLARIM</span>
              </div>
              {links.aiSharesUrl && (
                <a
                  href={links.aiSharesUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#162C49] whitespace-nowrap"
                >
                  <span>Bağlantıyı Aç</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>

            <div>
              <label htmlFor="ai-title" className="mb-1 block text-xs font-semibold text-[#44403C]">
                Buton / Kart Başlığı
              </label>
              <input
                id="ai-title"
                type="text"
                value={aiTitle}
                onChange={(e) => setAiTitle(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 text-sm text-[#1C1917] focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="ai-url" className="mb-1 block text-xs font-semibold text-[#44403C]">
                Paylaşım Linki (URL)
              </label>
              <input
                id="ai-url"
                type="url"
                value={aiUrl}
                onChange={(e) => setAiUrl(e.target.value)}
                placeholder="https://..."
                className="h-10 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 font-mono text-xs text-[#1C1917] focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
              />
              <p className="mt-1.5 text-xs text-[#78716C]">
                Paylaşım sayfanızın tam adresini (https:// ile) buraya yapıştırın.
              </p>
            </div>
          </div>
        </section>

        {/* Image Archive Card */}
        <section className="flex flex-col justify-between rounded-xl border border-[#E7E2D8] bg-white p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[#1E3A5F]">
                <FolderOpen className="h-4 w-4" aria-hidden="true" />
                <span>OLUŞTURULAN RESİMLER ARŞİVİ</span>
              </div>
              {links.imageArchiveUrl && (
                <a
                  href={links.imageArchiveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#162C49] whitespace-nowrap"
                >
                  <span>Klasörü Aç</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>

            <div className="relative h-32 w-full overflow-hidden rounded-lg border border-[#E7E2D8] bg-[#F3EFE6]">
              {!archiveImgFailed ? (
                <img
                  src={archivalFoldersImg}
                  alt="Görsel arşiv klasörleri"
                  referrerPolicy="no-referrer"
                  onError={() => setArchiveImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-[#78716C]">
                  Görsel Arşiv Klasörü
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="archive-title"
                className="mb-1 block text-xs font-semibold text-[#44403C]"
              >
                Buton / Kart Başlığı
              </label>
              <input
                id="archive-title"
                type="text"
                value={archiveTitle}
                onChange={(e) => setArchiveTitle(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 text-sm text-[#1C1917] focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="archive-url"
                className="mb-1 block text-xs font-semibold text-[#44403C]"
              >
                Resim Arşivi Klasör Linki (URL)
              </label>
              <input
                id="archive-url"
                type="url"
                value={archiveUrl}
                onChange={(e) => setArchiveUrl(e.target.value)}
                placeholder="https://drive.google.com/..."
                className="h-10 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 font-mono text-xs text-[#1C1917] focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
              />
            </div>
          </div>
        </section>

        <div className="flex justify-end lg:col-span-2">
          <button
            type="submit"
            disabled={savingMain}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-[#1E3A5F] px-6 text-sm font-semibold text-white hover:bg-[#162C49] disabled:opacity-60"
          >
            <Check className="h-4 w-4" aria-hidden="true" />
            <span>{savingMain ? 'Kaydediliyor...' : 'Ana Bağlantıları Kaydet'}</span>
          </button>
        </div>
      </form>

      {/* Extra Curated Links */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[#E7E2D8] bg-white p-6 lg:col-span-5">
          <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
            Ek Kaynak veya Klasör Ekle
          </h2>
          <p className="mt-1 text-xs text-[#57534E]">
            Ders sunumları, EBA bağlantıları veya ek yapay zeka panolarını burada saklayın.
          </p>

          <form onSubmit={handleAddResource} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="res-title" className="mb-1 block text-xs font-semibold text-[#44403C]">
                Başlık
              </label>
              <input
                id="res-title"
                type="text"
                required
                value={resTitle}
                onChange={(e) => setResTitle(e.target.value)}
                placeholder="Örn. 11. Sınıf Hikâye Ünitesi Görselleri"
                className="h-10 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 text-sm text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="res-cat" className="mb-1 block text-xs font-semibold text-[#44403C]">
                Kategori
              </label>
              <select
                id="res-cat"
                value={resCat}
                onChange={(e) => setResCat(e.target.value as 'ai' | 'archive' | 'literature')}
                className="h-10 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 text-sm text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
              >
                <option value="literature">Edebiyat Kaynağı</option>
                <option value="ai">Yapay Zeka</option>
                <option value="archive">Görsel Arşiv</option>
              </select>
            </div>

            <div>
              <label htmlFor="res-url" className="mb-1 block text-xs font-semibold text-[#44403C]">
                Bağlantı (https://...)
              </label>
              <input
                id="res-url"
                type="url"
                required
                value={resUrl}
                onChange={(e) => setResUrl(e.target.value)}
                placeholder="https://..."
                className="h-10 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 font-mono text-xs text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="res-desc" className="mb-1 block text-xs font-semibold text-[#44403C]">
                Kısa Açıklama
              </label>
              <input
                id="res-desc"
                type="text"
                value={resDesc}
                onChange={(e) => setResDesc(e.target.value)}
                placeholder="İsteğe bağlı not"
                className="h-10 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 text-sm text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={addingRes}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#1E3A5F] px-4 text-xs font-semibold text-white hover:bg-[#162C49] disabled:opacity-60"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{addingRes ? 'Ekleniyor...' : 'Kaynağı Ekle'}</span>
            </button>
          </form>
        </div>

        <div className="rounded-xl border border-[#E7E2D8] bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#E7E2D8] pb-3">
            <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
              Kayıtlı Bağlantılar ({links.extraResources.length})
            </h2>
          </div>

          {links.extraResources.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Link2 className="h-6 w-6 text-[#A8A29E]" aria-hidden="true" />
              <p className="mt-2 text-sm text-[#57534E]">Henüz ek kaynak bağlantısı eklenmedi.</p>
            </div>
          ) : (
            <ul className="divide-y divide-[#F3EFE6]">
              {links.extraResources.map((item) => (
                <li key={item.id} className="flex items-start justify-between gap-4 py-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-xs text-[#78716C]">
                      <span className="font-semibold text-[#1E3A5F]">
                        {categoryLabel(item.category)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate font-mono">{item.url}</span>
                    </div>
                    <p className="font-medium text-[#1C1917]">{item.title}</p>
                    {item.description && (
                      <p className="text-xs text-[#57534E]">{item.description}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 text-xs font-semibold text-[#1C1917] hover:border-[#1E3A5F] hover:text-[#1E3A5F]"
                    >
                      <span>Aç</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleDeleteResource(item.id)}
                      aria-label={`${item.title} bağlantısını sil`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#78716C] hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
