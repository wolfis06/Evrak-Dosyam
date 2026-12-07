import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Trash2,
} from 'lucide-react';
import {useEffect, useMemo, useState} from 'react';
import type {FormEvent} from 'react';
import {api} from '../api/client.ts';
import type {CalendarEvent} from '../types.ts';

interface CalendarClockViewProps {
  events: CalendarEvent[];
  onEventsUpdated: (next: CalendarEvent[]) => void;
}

const WEEKDAYS = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
const WEEKDAYS_SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function CalendarClockView({events, onEventsUpdated}: CalendarClockViewProps) {
  const [now, setNow] = useState(() => new Date());
  const [viewMonth, setViewMonth] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(new Date()));

  const [title, setTitle] = useState('');
  const [time, setTime] = useState('09:00');
  const [category, setCategory] = useState<'ders' | 'sinav' | 'odev' | 'toplanti'>('ders');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const todayKey = toDateKey(now);
  const year = viewMonth.getFullYear();
  const month = viewMonth.getMonth();
  const firstDayOfMonth = new Date(year, month, 1);
  const startOffset = (firstDayOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const evt of events) {
      const list = map.get(evt.date) ?? [];
      list.push(evt);
      map.set(evt.date, list);
    }
    return map;
  }, [events]);

  const selectedDayEvents = eventsByDate.get(selectedDate) ?? [];

  const formattedClock = now.toLocaleTimeString('tr-TR', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
  const formattedToday = now.toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    weekday: 'long',
  });

  const selectedDateReadable = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    return dt.toLocaleDateString('tr-TR', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      weekday: 'long',
    });
  }, [selectedDate]);

  const categoryLabel = (cat: CalendarEvent['category']) => {
    switch (cat) {
      case 'ders':
        return 'Ders';
      case 'sinav':
        return 'Sınav';
      case 'odev':
        return 'Ödev / Takip';
      case 'toplanti':
        return 'Toplantı';
    }
  };

  const handleAddEvent = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Etkinlik başlığı zorunludur.');
      return;
    }
    setError('');
    setSaving(true);
    try {
      const res = await api.addCalendarEvent({
        date: selectedDate,
        time: time || '09:00',
        title: title.trim(),
        category,
        description: description.trim(),
      });
      onEventsUpdated(res.calendarEvents);
      setTitle('');
      setDescription('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Etkinlik eklenemedi.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEvent = async (id: string) => {
    try {
      const res = await api.deleteCalendarEvent(id);
      onEventsUpdated(res.calendarEvents);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Etkinlik silinemedi.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Clock Strip */}
      <section className="flex flex-col justify-between gap-4 rounded-xl border border-[#E7E2D8] bg-[#1C1917] p-6 text-white sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-widest text-white/75">
            <Clock className="h-4 w-4" aria-hidden="true" />
            <span>SAAT VE TAKVİM PLANLAYICI</span>
          </div>
          <h1 className="font-serif text-3xl font-semibold text-white">{formattedToday}</h1>
        </div>
        <div className="text-left sm:text-right">
          <p className="font-mono text-4xl font-semibold tracking-tight text-white tabular-nums sm:text-5xl">
            {formattedClock}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Monthly Calendar Grid */}
        <section className="rounded-xl border border-[#E7E2D8] bg-white p-6 lg:col-span-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#E7E2D8] pb-4">
            <div className="flex items-center gap-2">
              <CalendarIcon className="h-5 w-5 text-[#1E3A5F]" aria-hidden="true" />
              <h2 className="font-serif text-2xl font-semibold text-[#1C1917] capitalize">
                {viewMonth.toLocaleDateString('tr-TR', {month: 'long', year: 'numeric'})}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setViewMonth(new Date(year, month - 1, 1))}
                aria-label="Önceki ay"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] text-[#1C1917] hover:border-[#1E3A5F]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const t = new Date();
                  setViewMonth(new Date(t.getFullYear(), t.getMonth(), 1));
                  setSelectedDate(toDateKey(t));
                }}
                className="h-9 rounded-lg border border-[#D6CEBE] bg-white px-3 text-xs font-semibold text-[#1C1917] hover:border-[#1E3A5F]"
              >
                Bugün
              </button>
              <button
                type="button"
                onClick={() => setViewMonth(new Date(year, month + 1, 1))}
                aria-label="Sonraki ay"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] text-[#1C1917] hover:border-[#1E3A5F]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold text-[#78716C]">
            {WEEKDAYS.map((day, idx) => (
              <div key={day} className="py-1.5">
                <span className="hidden sm:inline">{day.slice(0, 3)}</span>
                <span className="sm:hidden">{WEEKDAYS_SHORT[idx]}</span>
              </div>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1.5">
            {Array.from({length: startOffset}).map((_, idx) => (
              <div key={`pad-${idx}`} className="h-16 rounded-lg bg-[#FBF9F5]/50" />
            ))}
            {Array.from({length: daysInMonth}).map((_, idx) => {
              const dayNum = idx + 1;
              const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
              const dayEvents = eventsByDate.get(key) ?? [];
              const isToday = key === todayKey;
              const isSelected = key === selectedDate;

              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedDate(key)}
                  className={`flex h-16 flex-col items-start justify-between rounded-lg border p-2 text-left transition-colors ${
                    isSelected
                      ? 'border-[#1E3A5F] bg-[#1E3A5F]/10'
                      : isToday
                        ? 'border-[#854D0E] bg-[#FBF9F5]'
                        : 'border-[#E7E2D8] bg-white hover:bg-[#FBF9F5]'
                  }`}
                >
                  <span
                    className={`font-mono text-xs font-semibold tabular-nums ${
                      isToday
                        ? 'text-[#854D0E]'
                        : isSelected
                          ? 'text-[#1E3A5F]'
                          : 'text-[#1C1917]'
                    }`}
                  >
                    {dayNum}
                  </span>
                  {dayEvents.length > 0 && (
                    <span className="w-full truncate font-mono text-[10px] font-medium text-[#1E3A5F] tabular-nums">
                      {dayEvents.length} kayıt
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected Date Events & Add Form */}
        <section className="space-y-6 rounded-xl border border-[#E7E2D8] bg-white p-6 lg:col-span-5">
          <div className="border-b border-[#E7E2D8] pb-3">
            <p className="text-xs font-semibold tracking-wider text-[#1E3A5F]">SEÇİLİ GÜN</p>
            <h2 className="mt-1 font-serif text-2xl font-semibold text-[#1C1917]">
              {selectedDateReadable}
            </h2>
          </div>

          {selectedDayEvents.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#D6CEBE] bg-[#FBF9F5] p-5 text-center text-xs text-[#57534E]">
              Bu gün için kayıtlı ders, sınav veya hatırlatma bulunmuyor.
            </div>
          ) : (
            <ul className="divide-y divide-[#F3EFE6]">
              {selectedDayEvents.map((evt) => (
                <li key={evt.id} className="flex items-start justify-between gap-3 py-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 text-xs text-[#78716C]">
                      <span className="font-mono font-semibold text-[#1E3A5F] tabular-nums">
                        {evt.time}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-[#854D0E]">
                        {categoryLabel(evt.category)}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-[#1C1917]">{evt.title}</p>
                    {evt.description && (
                      <p className="text-xs text-[#57534E]">{evt.description}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleDeleteEvent(evt.id)}
                    aria-label={`${evt.title} etkinliğini sil`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#78716C] hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={handleAddEvent} className="space-y-3 border-t border-[#E7E2D8] pt-4">
            <h3 className="text-sm font-semibold text-[#1C1917]">Ders veya Hatırlatma Ekle</h3>
            {error && <p className="text-xs font-medium text-red-700">{error}</p>}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="evt-time" className="mb-1 block text-xs font-semibold text-[#44403C]">
                  Saat
                </label>
                <input
                  id="evt-time"
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 font-mono text-xs text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="evt-cat" className="mb-1 block text-xs font-semibold text-[#44403C]">
                  Tür
                </label>
                <select
                  id="evt-cat"
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as 'ders' | 'sinav' | 'odev' | 'toplanti')
                  }
                  className="h-10 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 text-xs text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
                >
                  <option value="ders">Ders</option>
                  <option value="sinav">Sınav</option>
                  <option value="odev">Ödev / Takip</option>
                  <option value="toplanti">Toplantı</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="evt-title" className="mb-1 block text-xs font-semibold text-[#44403C]">
                Başlık
              </label>
              <input
                id="evt-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Örn. 10-B Divan Şiiri Değerlendirmesi"
                className="h-10 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 text-sm text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="evt-desc" className="mb-1 block text-xs font-semibold text-[#44403C]">
                Not (İsteğe bağlı)
              </label>
              <input
                id="evt-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Sınıf, ders konusu veya hatırlatma"
                className="h-10 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 text-sm text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#1E3A5F] px-4 text-xs font-semibold text-white hover:bg-[#162C49] disabled:opacity-60"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{saving ? 'Kaydediliyor...' : 'Takvime Ekle'}</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
