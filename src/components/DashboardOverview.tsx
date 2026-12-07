import {
  ArrowRight,
  BookMarked,
  Calendar as CalendarIcon,
  Check,
  Clock,
  ExternalLink,
  FolderOpen,
  Link2,
  Sparkles,
  Users,
} from 'lucide-react';
import {useEffect, useState} from 'react';
import type {FormEvent} from 'react';
import {api} from '../api/client.ts';
import archivalFoldersImg from '../assets/images/archival_art_folders_1796652656105.jpg';
import type {
  AppView,
  CalendarEvent,
  LinksConfig,
  Poem,
  StudentRow,
  UserInfo,
} from '../types.ts';

interface DashboardOverviewProps {
  user: UserInfo;
  columns: string[];
  students: StudentRow[];
  links: LinksConfig;
  calendarEvents: CalendarEvent[];
  activePoem: Poem;
  allPoems: Poem[];
  onSelectPoem: (poemId: string) => Promise<void>;
  onUpdateLinks: (next: Partial<LinksConfig>) => Promise<void>;
  onNavigate: (view: AppView) => void;
}

const WEEKDAYS_SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function DashboardOverview({
  user,
  columns,
  students,
  links,
  calendarEvents,
  activePoem,
  allPoems,
  onSelectPoem,
  onUpdateLinks,
  onNavigate,
}: DashboardOverviewProps) {
  const [now, setNow] = useState(() => new Date());
  const [editingLink, setEditingLink] = useState<'ai' | 'archive' | null>(null);
  const [linkDraft, setLinkDraft] = useState('');
  const [linkError, setLinkError] = useState('');
  const [savingLink, setSavingLink] = useState(false);
  const [archiveImgFailed, setArchiveImgFailed] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const totalCells = students.length * columns.length;
  const filledCells = students.reduce((acc, stu) => {
    return (
      acc +
      columns.filter((col) => (stu.values[col] || '').trim().length > 0).length
    );
  }, 0);
  const completionPct =
    totalCells > 0 ? Math.round((filledCells / totalCells) * 100) : 0;

  const formattedTime = now.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const formattedDate = now.toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    weekday: 'long',
  });

  // Build mini calendar for current month
  const year = now.getFullYear();
  const month = now.getMonth();
  const firstDay = new Date(year, month, 1);
  const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayKey = toDateKey(now);
  const eventDates = new Set(calendarEvents.map((e) => e.date));
  const todayEvents = calendarEvents.filter((e) => e.date === todayKey);

  const openEditor = (kind: 'ai' | 'archive') => {
    setEditingLink(kind);
    setLinkDraft(kind === 'ai' ? links.aiSharesUrl : links.imageArchiveUrl);
    setLinkError('');
  };

  const handleSaveLink = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingLink) return;
    setLinkError('');
    setSavingLink(true);
    try {
      if (editingLink === 'ai') {
        await onUpdateLinks({aiSharesUrl: linkDraft.trim()});
      } else {
        await onUpdateLinks({imageArchiveUrl: linkDraft.trim()});
      }
      setEditingLink(null);
    } catch (err) {
      setLinkError(err instanceof Error ? err.message : 'Bağlantı kaydedilemedi.');
    } finally {
      setSavingLink(false);
    }
  };

  const handlePoemChange = async (id: string) => {
    try {
      await api.setActivePoem(id);
    } catch {
      // handled by parent
    }
    await onSelectPoem(id);
  };

  return (
    <div className="space-y-8">
      {/* Hero Banner: Literary Greeting + Live Clock & Background Poem Switcher */}
      <section className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        <div className="flex flex-col justify-between rounded-xl border border-[#E7E2D8] bg-white p-6 sm:p-8 lg:col-span-8">
          <div className="space-y-3">
            <p className="text-xs font-semibold tracking-widest text-[#1E3A5F]">
              TÜRK DİLİ VE EDEBİYATI ÖĞRETMEN ÇALIŞMA MASASI
            </p>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-[#1C1917] sm:text-4xl [text-wrap:balance]">
              Hoş geldiniz, {user.displayName}
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[#57534E]">
              Öğrenci takip çizelgelerinizi işleyin, yapay zeka paylaşımlarınıza ve görsel
              arşivinize tek dokunuşla ulaşın, ders takviminizi düzenleyin.
            </p>
          </div>

          <div className="mt-6 flex flex-col gap-4 border-t border-[#E7E2D8] pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="font-serif text-lg italic text-[#1C1917]">
                “{activePoem.lines[0]} {activePoem.lines[1] || ''}”
              </p>
              <p className="text-xs text-[#78716C]">
                {activePoem.poet} · {activePoem.title}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <label
                htmlFor="overview-poem-select"
                className="text-xs font-medium text-[#57534E] whitespace-nowrap"
              >
                Arka Plan Şiiri:
              </label>
              <select
                id="overview-poem-select"
                value={activePoem.id}
                onChange={(e) => void handlePoemChange(e.target.value)}
                className="h-9 rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 text-xs font-medium text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
              >
                {allPoems.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.poet} — {p.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Live Clock & Date Card */}
        <div className="flex flex-col justify-between rounded-xl border border-[#E7E2D8] bg-[#1C1917] p-6 text-white sm:p-8 lg:col-span-4">
          <div className="flex items-center justify-between text-xs font-medium tracking-wider text-white/70">
            <span className="flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>CANLI SAAT VE TARİH</span>
            </span>
            <span>TR</span>
          </div>

          <div className="my-4">
            <p className="font-mono text-4xl font-semibold tracking-tight text-white tabular-nums sm:text-5xl">
              {formattedTime}
            </p>
            <p className="mt-2 text-sm font-medium text-white/85">{formattedDate}</p>
          </div>

          <div className="flex items-center justify-between border-t border-white/15 pt-4 text-xs">
            <span className="text-white/75 tabular-nums">
              Bugün {todayEvents.length} etkinlik
            </span>
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="inline-flex items-center gap-1.5 font-semibold text-white hover:underline whitespace-nowrap shrink-0"
            >
              <span>Takvimi Aç</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* 3 Primary Portal Cards */}
      <section aria-label="Ana Modüller" className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3">
        {/* Card 1: Öğrenci Takip */}
        <article className="flex flex-col justify-between rounded-xl border border-[#E7E2D8] bg-white p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wider text-[#1E3A5F]">
                01. VERİ İŞLEME
              </span>
              <Users className="h-5 w-5 text-[#1E3A5F]" aria-hidden="true" />
            </div>

            <div className="space-y-1.5">
              <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
                Öğrenci Takip Sayfası
              </h2>
              <p className="text-sm leading-relaxed text-[#57534E]">
                Öğrenci listelerinizi düzenleyin, 1–4 takip sütunlarına not/durum işleyin, CSV
                aktarın veya Excel uyumlu dışa aktarın.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 border-t border-[#E7E2D8] pt-4 text-xs">
              <div>
                <p className="text-[#78716C]">Öğrenci</p>
                <p className="mt-0.5 font-mono text-lg font-semibold text-[#1C1917] tabular-nums">
                  {students.length}
                </p>
              </div>
              <div>
                <p className="text-[#78716C]">Sütun</p>
                <p className="mt-0.5 font-mono text-lg font-semibold text-[#1C1917] tabular-nums">
                  {columns.length}
                </p>
              </div>
              <div>
                <p className="text-[#78716C]">Doluluk</p>
                <p className="mt-0.5 font-mono text-lg font-semibold text-[#1E3A5F] tabular-nums">
                  %{completionPct}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6">
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#1E3A5F] px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#162C49] whitespace-nowrap"
            >
              <span>Öğrenci Takip ve Veri İşleme</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </article>

        {/* Card 2: Yapay Zeka Paylaşımlarım */}
        <article className="flex flex-col justify-between rounded-xl border border-[#E7E2D8] bg-white p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wider text-[#854D0E]">
                02. HARİCİ BAĞLANTI
              </span>
              <Sparkles className="h-5 w-5 text-[#854D0E]" aria-hidden="true" />
            </div>

            <div className="space-y-1.5">
              <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
                {links.aiSharesTitle}
              </h2>
              <p className="text-sm leading-relaxed text-[#57534E]">
                Derslerinizde ve çalışmalarınızda ürettiğiniz yapay zeka içeriklerine ve paylaşım
                bağlantınıza hızlıca ulaşın.
              </p>
            </div>

            {editingLink === 'ai' ? (
              <form onSubmit={handleSaveLink} className="space-y-2 border-t border-[#E7E2D8] pt-3">
                <label htmlFor="ai-url-inline" className="block text-xs font-semibold text-[#44403C]">
                  Paylaşım Bağlantısı (https://...)
                </label>
                <input
                  id="ai-url-inline"
                  type="url"
                  value={linkDraft}
                  onChange={(e) => setLinkDraft(e.target.value)}
                  placeholder="https://..."
                  className="h-9 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 text-xs text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
                />
                {linkError && <p className="text-xs font-medium text-red-700">{linkError}</p>}
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={savingLink}
                    className="inline-flex h-8 items-center gap-1 rounded-md bg-[#1E3A5F] px-3 text-xs font-semibold text-white hover:bg-[#162C49]"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{savingLink ? 'Kaydediliyor...' : 'Kaydet'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingLink(null)}
                    className="h-8 rounded-md border border-[#D6CEBE] px-3 text-xs font-medium text-[#57534E] hover:bg-[#FBF9F5]"
                  >
                    Vazgeç
                  </button>
                </div>
              </form>
            ) : (
              <div className="border-t border-[#E7E2D8] pt-3 text-xs">
                {links.aiSharesUrl ? (
                  <p className="truncate font-mono text-[#44403C]">{links.aiSharesUrl}</p>
                ) : (
                  <p className="text-[#78716C]">
                    Bağlantı henüz tanımlanmadı. Aşağıdan linkinizi ekleyebilirsiniz.
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="mt-6 flex items-center gap-2">
            {links.aiSharesUrl ? (
              <a
                href={links.aiSharesUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#1E3A5F] px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#162C49] whitespace-nowrap"
              >
                <span>Paylaşımları Aç</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            ) : (
              <button
                type="button"
                onClick={() => openEditor('ai')}
                className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#1E3A5F] px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#162C49] whitespace-nowrap"
              >
                <Link2 className="h-4 w-4" aria-hidden="true" />
                <span>Bağlantı Ekle</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => openEditor('ai')}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 text-xs font-semibold text-[#44403C] hover:border-[#1E3A5F] hover:text-[#1E3A5F] whitespace-nowrap"
            >
              Düzenle
            </button>
          </div>
        </article>

        {/* Card 3: Oluşturulan Resimler Arşivi */}
        <article className="flex flex-col justify-between rounded-xl border border-[#E7E2D8] bg-white p-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold tracking-wider text-[#1E3A5F]">
                03. GÖRSEL ARŞİV
              </span>
              <FolderOpen className="h-5 w-5 text-[#1E3A5F]" aria-hidden="true" />
            </div>

            <div className="relative h-28 w-full overflow-hidden rounded-lg border border-[#E7E2D8] bg-[#F3EFE6]">
              {!archiveImgFailed ? (
                <img
                  src={archivalFoldersImg}
                  alt="Düzenli arşiv dosyaları ve edebi illüstrasyonlar"
                  referrerPolicy="no-referrer"
                  onError={() => setArchiveImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-xs font-medium text-[#78716C]">
                  Görsel Arşiv Klasörü
                </div>
              )}
            </div>

            <div className="space-y-1">
              <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
                {links.imageArchiveTitle}
              </h2>
              <p className="text-sm leading-relaxed text-[#57534E]">
                Sürekli oluşturduğunuz görsellerin saklandığı klasör bağlantısını doğrudan açın.
              </p>
            </div>

            {editingLink === 'archive' ? (
              <form onSubmit={handleSaveLink} className="space-y-2 border-t border-[#E7E2D8] pt-3">
                <label
                  htmlFor="archive-url-inline"
                  className="block text-xs font-semibold text-[#44403C]"
                >
                  Arşiv Klasörü Bağlantısı (https://...)
                </label>
                <input
                  id="archive-url-inline"
                  type="url"
                  value={linkDraft}
                  onChange={(e) => setLinkDraft(e.target.value)}
                  placeholder="https://drive.google.com/..."
                  className="h-9 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 text-xs text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
                />
                {linkError && <p className="text-xs font-medium text-red-700">{linkError}</p>}
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={savingLink}
                    className="inline-flex h-8 items-center gap-1 rounded-md bg-[#1E3A5F] px-3 text-xs font-semibold text-white hover:bg-[#162C49]"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{savingLink ? 'Kaydediliyor...' : 'Kaydet'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingLink(null)}
                    className="h-8 rounded-md border border-[#D6CEBE] px-3 text-xs font-medium text-[#57534E] hover:bg-[#FBF9F5]"
                  >
                    Vazgeç
                  </button>
                </div>
              </form>
            ) : (
              <div className="border-t border-[#E7E2D8] pt-3 text-xs">
                {links.imageArchiveUrl ? (
                  <p className="truncate font-mono text-[#44403C]">{links.imageArchiveUrl}</p>
                ) : (
                  <p className="text-[#78716C]">
                    Arşiv klasörü bağlantısı henüz eklenmedi.
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="mt-6 flex items-center gap-2">
            {links.imageArchiveUrl ? (
              <a
                href={links.imageArchiveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#1E3A5F] px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#162C49] whitespace-nowrap"
              >
                <span>Resim Arşivini Aç</span>
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </a>
            ) : (
              <button
                type="button"
                onClick={() => openEditor('archive')}
                className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-[#1E3A5F] px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#162C49] whitespace-nowrap"
              >
                <Link2 className="h-4 w-4" aria-hidden="true" />
                <span>Arşiv Linki Ekle</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => openEditor('archive')}
              className="inline-flex h-10 items-center justify-center rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 text-xs font-semibold text-[#44403C] hover:border-[#1E3A5F] hover:text-[#1E3A5F] whitespace-nowrap"
            >
              Düzenle
            </button>
          </div>
        </article>
      </section>

      {/* Bottom Split: Student Preview Table + Mini Calendar */}
      <section className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Student Tracking Snapshot */}
        <div className="rounded-xl border border-[#E7E2D8] bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E7E2D8] pb-4">
            <div className="flex items-center gap-2.5">
              <BookMarked className="h-5 w-5 text-[#1E3A5F]" aria-hidden="true" />
              <div>
                <h3 className="font-serif text-xl font-semibold text-[#1C1917]">
                  Öğrenci Takip Çizelgesi Özeti
                </h3>
                <p className="text-xs text-[#78716C]">
                  Kayıtlı öğrenci listesi ve takip sütunlarının güncel durumu
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('students')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0"
            >
              <span>Tümünü İşle</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {students.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm text-[#57534E]">Henüz öğrenci kaydı bulunmuyor.</p>
              <button
                type="button"
                onClick={() => onNavigate('students')}
                className="mt-3 inline-flex h-9 items-center rounded-lg bg-[#1E3A5F] px-4 text-xs font-semibold text-white"
              >
                İlk Öğrenciyi Ekle
              </button>
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E7E2D8] text-xs font-semibold text-[#57534E]">
                    <th className="py-2.5 pr-4">ADI VE SOYADI</th>
                    <th className="px-3 py-2.5">Şube</th>
                    {columns.slice(0, 4).map((col) => (
                      <th key={col} className="px-3 py-2.5 text-center font-mono tabular-nums">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F3EFE6]">
                  {students.slice(0, 6).map((stu) => (
                    <tr key={stu.id} className="hover:bg-[#FBF9F5]">
                      <td className="py-2.5 pr-4 font-medium text-[#1C1917]">{stu.name}</td>
                      <td className="px-3 py-2.5 text-xs text-[#57534E]">{stu.className}</td>
                      {columns.slice(0, 4).map((col) => (
                        <td
                          key={col}
                          className="px-3 py-2.5 text-center font-mono text-xs text-[#44403C] tabular-nums"
                        >
                          {stu.values[col] || '—'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Mini Calendar */}
        <div className="rounded-xl border border-[#E7E2D8] bg-white p-6 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#E7E2D8] pb-4">
            <div className="flex items-center gap-2">
              <CalendarIcon className="h-5 w-5 text-[#1E3A5F]" aria-hidden="true" />
              <h3 className="font-serif text-xl font-semibold text-[#1C1917] capitalize">
                {now.toLocaleDateString('tr-TR', {month: 'long', year: 'numeric'})}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('calendar')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0"
            >
              <span>Planlayıcı</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-[#78716C]">
            {WEEKDAYS_SHORT.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1 text-center text-xs">
            {Array.from({length: startOffset}).map((_, idx) => (
              <div key={`empty-${idx}`} className="h-9" />
            ))}
            {Array.from({length: daysInMonth}).map((_, idx) => {
              const dayNum = idx + 1;
              const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
              const isToday = dateKey === todayKey;
              const hasEvent = eventDates.has(dateKey);

              return (
                <button
                  key={dateKey}
                  type="button"
                  onClick={() => onNavigate('calendar')}
                  className={`relative flex h-9 items-center justify-center rounded-lg font-mono tabular-nums transition-colors ${
                    isToday
                      ? 'bg-[#1E3A5F] font-semibold text-white'
                      : 'text-[#1C1917] hover:bg-[#F3EFE6]'
                  }`}
                >
                  <span>{dayNum}</span>
                  {hasEvent && (
                    <span
                      aria-hidden="true"
                      className={`absolute bottom-1 h-0.5 w-3 ${
                        isToday ? 'bg-white' : 'bg-[#854D0E]'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
