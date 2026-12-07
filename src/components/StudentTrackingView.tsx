import {
  Check,
  Columns3,
  Download,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {useMemo, useRef, useState} from 'react';
import type {ChangeEvent, FormEvent} from 'react';
import {api} from '../api/client.ts';
import type {StudentRow} from '../types.ts';

interface StudentTrackingViewProps {
  columns: string[];
  students: StudentRow[];
  onDataChange: (nextColumns: string[], nextStudents: StudentRow[]) => void;
}

export function StudentTrackingView({
  columns,
  students,
  onDataChange,
}: StudentTrackingViewProps) {
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('Tümü');
  const [showAddForm, setShowAddForm] = useState(false);
  const [showColumnModal, setShowColumnModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);

  // Add student state
  const [newName, setNewName] = useState('');
  const [newClass, setNewClass] = useState('9-A');
  const [newNumber, setNewNumber] = useState('');
  const [newNote, setNewNote] = useState('');
  const [addingStudent, setAddingStudent] = useState(false);

  // Column editor state
  const [columnDrafts, setColumnDrafts] = useState<Array<{original: string; label: string}>>([]);
  const [newColumnName, setNewColumnName] = useState('');
  const [savingColumns, setSavingColumns] = useState(false);

  // CSV Import state
  const [csvText, setCsvText] = useState('');
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [importClass, setImportClass] = useState('9-A');
  const [importing, setImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Delete confirmation & feedback
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{type: 'ok' | 'err'; text: string} | null>(null);
  const [savingCell, setSavingCell] = useState<string | null>(null);

  const classes = useMemo(() => {
    const set = new Set<string>(students.map((s) => s.className).filter(Boolean));
    return ['Tümü', ...Array.from(set).sort((a, b) => a.localeCompare(b, 'tr'))];
  }, [students]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('tr');
    return students.filter((stu) => {
      if (classFilter !== 'Tümü' && stu.className !== classFilter) return false;
      if (!q) return true;
      return (
        stu.name.toLocaleLowerCase('tr').includes(q) ||
        stu.studentNumber.toLocaleLowerCase('tr').includes(q) ||
        stu.note.toLocaleLowerCase('tr').includes(q)
      );
    });
  }, [students, search, classFilter]);

  const totalCells = students.length * columns.length;
  const filledCells = students.reduce(
    (acc, stu) =>
      acc + columns.filter((col) => (stu.values[col] || '').trim().length > 0).length,
    0,
  );
  const completionRate = totalCells > 0 ? Math.round((filledCells / totalCells) * 100) : 0;

  const showToast = (type: 'ok' | 'err', text: string) => {
    setFeedback({type, text});
  };

  const handleCellUpdate = async (student: StudentRow, col: string, nextValue: string) => {
    const cellKey = `${student.id}:${col}`;
    if ((student.values[col] ?? '') === nextValue) return;
    setSavingCell(cellKey);
    try {
      const nextValues = {...student.values, [col]: nextValue};
      const res = await api.updateStudent(student.id, {values: nextValues});
      onDataChange(
        columns,
        students.map((s) => (s.id === student.id ? res.student : s)),
      );
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Veri güncellenemedi.');
    } finally {
      setSavingCell(null);
    }
  };

  const handleFieldUpdate = async (
    student: StudentRow,
    patch: Partial<Pick<StudentRow, 'name' | 'className' | 'studentNumber' | 'note'>>,
  ) => {
    try {
      const res = await api.updateStudent(student.id, patch);
      onDataChange(
        columns,
        students.map((s) => (s.id === student.id ? res.student : s)),
      );
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Öğrenci bilgisi güncellenemedi.');
    }
  };

  const handleAddStudent = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      showToast('err', 'Öğrenci adı ve soyadı zorunludur.');
      return;
    }
    setAddingStudent(true);
    try {
      const values: Record<string, string> = {};
      columns.forEach((c) => {
        values[c] = '';
      });
      const res = await api.addStudent({
        name: newName.trim().toLocaleUpperCase('tr'),
        className: newClass.trim() || '9-A',
        studentNumber: newNumber.trim(),
        values,
        note: newNote.trim(),
      });
      onDataChange(columns, [...students, res.student]);
      setNewName('');
      setNewNumber('');
      setNewNote('');
      setShowAddForm(false);
      showToast('ok', `${res.student.name} listeye eklendi.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Öğrenci eklenemedi.');
    } finally {
      setAddingStudent(false);
    }
  };

  const handleDeleteStudent = async (id: string) => {
    try {
      await api.deleteStudent(id);
      onDataChange(
        columns,
        students.filter((s) => s.id !== id),
      );
      setConfirmDeleteId(null);
      showToast('ok', 'Öğrenci kaydı silindi.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Silme işlemi başarısız.');
    }
  };

  const openColumnEditor = () => {
    setColumnDrafts(columns.map((c) => ({original: c, label: c})));
    setNewColumnName('');
    setShowColumnModal(true);
  };

  const handleSaveColumns = async (e: FormEvent) => {
    e.preventDefault();
    const cleanedDrafts = columnDrafts
      .map((d) => ({...d, label: d.label.trim()}))
      .filter((d) => d.label.length > 0);
    if (cleanedDrafts.length === 0) {
      showToast('err', 'En az bir takip sütunu kalmalıdır.');
      return;
    }

    const renameMap: Record<string, string> = {};
    cleanedDrafts.forEach((d) => {
      if (d.original) {
        renameMap[d.original] = d.label;
      }
    });

    setSavingColumns(true);
    try {
      const res = await api.updateColumns(
        cleanedDrafts.map((d) => d.label),
        renameMap,
      );
      onDataChange(res.columns, res.students);
      setShowColumnModal(false);
      showToast('ok', 'Takip sütunları güncellendi.');
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Sütunlar güncellenemedi.');
    } finally {
      setSavingColumns(false);
    }
  };

  const handleCsvFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
  };

  const handleImportCsv = async (e: FormEvent) => {
    e.preventDefault();
    if (!csvText.trim()) {
      showToast('err', 'İçe aktarılacak CSV metni veya dosyası seçin.');
      return;
    }
    setImporting(true);
    try {
      const res = await api.importCsv({
        csvText,
        mode: importMode,
        className: importClass.trim() || '9-A',
      });
      onDataChange(res.columns, res.students);
      setShowImportModal(false);
      setCsvText('');
      showToast('ok', `${res.importedCount} öğrenci kaydı başarıyla işlendi.`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'CSV aktarılamadı.');
    } finally {
      setImporting(false);
    }
  };

  const handleExportCsv = () => {
    const escapeCell = (val: string) => {
      if (val.includes(',') || val.includes('"') || val.includes('\n')) {
        return `"${val.replace(/"/g, '""')}"`;
      }
      return val;
    };
    const header = ['ADI VE SOYADI', 'ŞUBE', 'NO', ...columns, 'NOT'].map(escapeCell).join(',');
    const rows = filteredStudents.map((stu) => {
      const cols = columns.map((c) => stu.values[c] ?? '');
      return [stu.name, stu.className, stu.studentNumber, ...cols, stu.note]
        .map(escapeCell)
        .join(',');
    });
    const csvContent = `\uFEFF${[header, ...rows].join('\r\n')}`;
    const blob = new Blob([csvContent], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ogrenci-takip-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('ok', 'CSV dosyası indirildi.');
  };

  return (
    <div className="space-y-6">
      {/* Header & Summary KPI Strip */}
      <section className="rounded-xl border border-[#E7E2D8] bg-white p-6">
        <div className="flex flex-col gap-4 border-b border-[#E7E2D8] pb-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-1">
            <p className="text-xs font-semibold tracking-widest text-[#1E3A5F]">
              ÖĞRENCİ TAKİP VE VERİ İŞLEME MERKEZİ
            </p>
            <h1 className="font-serif text-3xl font-semibold tracking-tight text-[#1C1917]">
              Sınıf Takip Çizelgesi
            </h1>
            <p className="text-sm text-[#57534E]">
              Hücrelere doğrudan yazın veya hızlı onay işaretlerini kullanın; değişiklikler anında
              kaydedilir.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowAddForm((prev) => !prev)}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#1E3A5F] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#162C49] whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Öğrenci Ekle</span>
            </button>
            <button
              type="button"
              onClick={openColumnEditor}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-4 text-xs font-semibold text-[#1C1917] transition-colors hover:border-[#1E3A5F] hover:text-[#1E3A5F] whitespace-nowrap shrink-0"
            >
              <Columns3 className="h-4 w-4" aria-hidden="true" />
              <span>Sütunları Düzenle</span>
            </button>
            <button
              type="button"
              onClick={() => setShowImportModal(true)}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-4 text-xs font-semibold text-[#1C1917] transition-colors hover:border-[#1E3A5F] hover:text-[#1E3A5F] whitespace-nowrap shrink-0"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>CSV İçe Aktar</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#D6CEBE] bg-white px-4 text-xs font-semibold text-[#1C1917] transition-colors hover:border-[#1E3A5F] hover:text-[#1E3A5F] whitespace-nowrap shrink-0"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>CSV İndir</span>
            </button>
          </div>
        </div>

        {/* 4-column metric row */}
        <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="border-r border-[#F3EFE6] pr-4">
            <p className="text-xs text-[#78716C]">Toplam Öğrenci</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#1C1917] tabular-nums">
              {students.length}
            </p>
          </div>
          <div className="sm:border-r sm:border-[#F3EFE6] sm:pr-4">
            <p className="text-xs text-[#78716C]">Takip Sütunu</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#1C1917] tabular-nums">
              {columns.length}
            </p>
          </div>
          <div className="border-r border-[#F3EFE6] pr-4">
            <p className="text-xs text-[#78716C]">İşlenen Veri Hücresi</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#1C1917] tabular-nums">
              {filledCells} / {totalCells}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#78716C]">Genel Tamamlanma</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-[#1E3A5F] tabular-nums">
              %{completionRate}
            </p>
          </div>
        </div>
      </section>

      {feedback && (
        <div
          role="status"
          className={`flex items-center justify-between rounded-lg border px-4 py-3 text-sm font-medium ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Bildirimi kapat"
            className="text-current opacity-70 hover:opacity-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Inline Add Student Form */}
      {showAddForm && (
        <section className="rounded-xl border border-[#1E3A5F]/30 bg-white p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
              Yeni Öğrenci Ekle
            </h2>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-xs font-medium text-[#57534E] hover:text-[#1C1917]"
            >
              Kapat
            </button>
          </div>
          <form onSubmit={handleAddStudent} className="grid grid-cols-1 gap-4 sm:grid-cols-12">
            <div className="sm:col-span-4">
              <label htmlFor="stu-name" className="mb-1 block text-xs font-semibold text-[#44403C]">
                ADI VE SOYADI
              </label>
              <input
                id="stu-name"
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Örn. ZEYNEP KAYA"
                className="h-10 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 text-sm text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="stu-class" className="mb-1 block text-xs font-semibold text-[#44403C]">
                Şube
              </label>
              <input
                id="stu-class"
                type="text"
                value={newClass}
                onChange={(e) => setNewClass(e.target.value)}
                placeholder="9-A"
                className="h-10 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 text-sm text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="stu-no" className="mb-1 block text-xs font-semibold text-[#44403C]">
                Okul No
              </label>
              <input
                id="stu-no"
                type="text"
                value={newNumber}
                onChange={(e) => setNewNumber(e.target.value)}
                placeholder="103"
                className="h-10 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 font-mono text-sm text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>
            <div className="sm:col-span-4">
              <label htmlFor="stu-note" className="mb-1 block text-xs font-semibold text-[#44403C]">
                Öğretmen Notu
              </label>
              <input
                id="stu-note"
                type="text"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="İsteğe bağlı gözlem notu"
                className="h-10 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 text-sm text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>
            <div className="flex items-center justify-end gap-2 sm:col-span-12">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="h-10 rounded-lg border border-[#D6CEBE] px-4 text-xs font-semibold text-[#57534E]"
              >
                Vazgeç
              </button>
              <button
                type="submit"
                disabled={addingStudent}
                className="h-10 rounded-lg bg-[#1E3A5F] px-5 text-xs font-semibold text-white hover:bg-[#162C49] disabled:opacity-60"
              >
                {addingStudent ? 'Ekleniyor...' : 'Kaydet'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Filter Bar + Spreadsheet Table */}
      <section className="rounded-xl border border-[#E7E2D8] bg-white p-6">
        <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Öğrenci adı, numara veya not ara..."
              aria-label="Öğrenci ara"
              className="h-10 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] pl-9 pr-3 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Interactive class filter segmented control */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F3EFE6] p-1">
            {classes.map((cls) => {
              const active = classFilter === cls;
              return (
                <button
                  key={cls}
                  type="button"
                  onClick={() => setClassFilter(cls)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white font-semibold text-[#1E3A5F] shadow-xs'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {cls}
                </button>
              );
            })}
          </div>
        </div>

        {filteredStudents.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[#D6CEBE] bg-[#FBF9F5] py-12 text-center">
            <p className="text-sm font-medium text-[#44403C]">
              Arama kriterlerinize uygun öğrenci kaydı bulunamadı.
            </p>
            <p className="mt-1 text-xs text-[#78716C]">
              Yeni öğrenci ekleyebilir veya CSV dosyasından liste aktarabilirsiniz.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#E7E2D8] bg-[#FBF9F5] text-xs font-semibold text-[#44403C]">
                  <th className="w-20 px-3 py-3 font-mono">NO</th>
                  <th className="min-w-[180px] px-3 py-3">ADI VE SOYADI</th>
                  <th className="w-24 px-3 py-3">ŞUBE</th>
                  {columns.map((col) => (
                    <th key={col} className="min-w-[110px] px-2 py-3 text-center">
                      {col}
                    </th>
                  ))}
                  <th className="min-w-[160px] px-3 py-3">NOT</th>
                  <th className="w-20 px-3 py-3 text-right font-mono">ORAN</th>
                  <th className="w-20 px-3 py-3 text-right">İŞLEM</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EFE6]">
                {filteredStudents.map((stu) => {
                  const filled = columns.filter(
                    (c) => (stu.values[c] || '').trim().length > 0,
                  ).length;
                  const pct =
                    columns.length > 0 ? Math.round((filled / columns.length) * 100) : 0;

                  return (
                    <tr key={stu.id} className="group hover:bg-[#FBF9F5]/80">
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          defaultValue={stu.studentNumber}
                          onBlur={(e) => {
                            if (e.target.value !== stu.studentNumber) {
                              void handleFieldUpdate(stu, {studentNumber: e.target.value});
                            }
                          }}
                          aria-label={`${stu.name} okul numarası`}
                          className="h-8 w-16 rounded border border-transparent bg-transparent px-1.5 font-mono text-xs text-[#57534E] tabular-nums hover:border-[#D6CEBE] focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          defaultValue={stu.name}
                          onBlur={(e) => {
                            const val = e.target.value.trim();
                            if (val && val !== stu.name) {
                              void handleFieldUpdate(stu, {name: val});
                            }
                          }}
                          aria-label={`${stu.name} adı ve soyadı`}
                          className="h-8 w-full rounded border border-transparent bg-transparent px-1.5 font-medium text-[#1C1917] hover:border-[#D6CEBE] focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
                        />
                      </td>
                      <td className="px-3 py-2">
                        <input
                          type="text"
                          defaultValue={stu.className}
                          onBlur={(e) => {
                            if (e.target.value !== stu.className) {
                              void handleFieldUpdate(stu, {className: e.target.value});
                            }
                          }}
                          aria-label={`${stu.name} şubesi`}
                          className="h-8 w-20 rounded border border-transparent bg-transparent px-1.5 text-xs text-[#57534E] hover:border-[#D6CEBE] focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
                        />
                      </td>

                      {columns.map((col) => {
                        const val = stu.values[col] ?? '';
                        const isSaving = savingCell === `${stu.id}:${col}`;
                        return (
                          <td key={col} className="px-2 py-2 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <input
                                type="text"
                                defaultValue={val}
                                key={`${stu.id}-${col}-${val}`}
                                onBlur={(e) => void handleCellUpdate(stu, col, e.target.value.trim())}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    (e.target as HTMLInputElement).blur();
                                  }
                                }}
                                placeholder="—"
                                aria-label={`${stu.name} ${col}`}
                                className={`h-8 w-16 rounded border px-1.5 text-center font-mono text-xs tabular-nums focus:border-[#1E3A5F] focus:bg-white focus:outline-none ${
                                  isSaving
                                    ? 'border-[#1E3A5F] bg-[#1E3A5F]/5'
                                    : val
                                      ? 'border-[#D6CEBE] bg-[#FBF9F5] font-semibold text-[#1C1917]'
                                      : 'border-[#E7E2D8] bg-white text-[#78716C]'
                                }`}
                              />
                              <button
                                type="button"
                                title="Hızlı Onay (+ / Temizle)"
                                aria-label={`${stu.name} ${col} hızlı işaretle`}
                                onClick={() =>
                                  void handleCellUpdate(stu, col, val === '+' ? '' : '+')
                                }
                                className={`flex h-7 w-7 items-center justify-center rounded border text-xs transition-colors ${
                                  val === '+'
                                    ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                                    : 'border-[#E7E2D8] bg-white text-[#78716C] hover:border-[#1E3A5F] hover:text-[#1E3A5F]'
                                }`}
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        );
                      })}

                      <td className="px-3 py-2">
                        <input
                          type="text"
                          defaultValue={stu.note}
                          onBlur={(e) => {
                            if (e.target.value !== stu.note) {
                              void handleFieldUpdate(stu, {note: e.target.value});
                            }
                          }}
                          placeholder="Not..."
                          aria-label={`${stu.name} notu`}
                          className="h-8 w-full rounded border border-transparent bg-transparent px-1.5 text-xs text-[#44403C] placeholder:text-[#A8A29E] hover:border-[#D6CEBE] focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
                        />
                      </td>

                      <td className="px-3 py-2 text-right font-mono text-xs font-semibold text-[#1E3A5F] tabular-nums">
                        %{pct}
                      </td>

                      <td className="px-3 py-2 text-right">
                        {confirmDeleteId === stu.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void handleDeleteStudent(stu.id)}
                              className="rounded bg-red-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-red-800"
                            >
                              Sil
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded border border-[#D6CEBE] px-2 py-1 text-[11px] text-[#57534E]"
                            >
                              İptal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(stu.id)}
                            aria-label={`${stu.name} kaydını sil`}
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#78716C] transition-colors hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Column Management Modal */}
      {showColumnModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-[#E7E2D8] bg-white p-6 shadow-lg">
            <div className="mb-4 flex items-center justify-between border-b border-[#E7E2D8] pb-3">
              <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
                Takip Sütunlarını Düzenle
              </h2>
              <button
                type="button"
                onClick={() => setShowColumnModal(false)}
                aria-label="Kapat"
                className="text-[#57534E] hover:text-[#1C1917]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveColumns} className="space-y-4">
              <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
                {columnDrafts.map((col, idx) => (
                  <div key={`${col.original}-${idx}`} className="flex items-center gap-2">
                    <span className="w-7 font-mono text-xs text-[#78716C] tabular-nums">
                      {idx + 1}.
                    </span>
                    <input
                      type="text"
                      value={col.label}
                      onChange={(e) => {
                        const val = e.target.value;
                        setColumnDrafts((prev) =>
                          prev.map((item, i) => (i === idx ? {...item, label: val} : item)),
                        );
                      }}
                      className="h-9 flex-1 rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 text-sm text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={columnDrafts.length <= 1}
                      onClick={() =>
                        setColumnDrafts((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Sütunu kaldır"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E7E2D8] text-[#78716C] hover:border-red-200 hover:text-red-700 disabled:opacity-40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2 border-t border-[#E7E2D8] pt-3">
                <input
                  type="text"
                  value={newColumnName}
                  onChange={(e) => setNewColumnName(e.target.value)}
                  placeholder="Yeni sütun adı (Örn. Şiir Ezberi)"
                  className="h-9 flex-1 rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 text-sm text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newColumnName.trim()) return;
                    setColumnDrafts((prev) => [
                      ...prev,
                      {original: '', label: newColumnName.trim()},
                    ]);
                    setNewColumnName('');
                  }}
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#D6CEBE] bg-white px-3 text-xs font-semibold text-[#1C1917] hover:border-[#1E3A5F]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Sütun Ekle</span>
                </button>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowColumnModal(false)}
                  className="h-10 rounded-lg border border-[#D6CEBE] px-4 text-xs font-semibold text-[#57534E]"
                >
                  İptal
                </button>
                <button
                  type="submit"
                  disabled={savingColumns}
                  className="h-10 rounded-lg bg-[#1E3A5F] px-5 text-xs font-semibold text-white hover:bg-[#162C49] disabled:opacity-60"
                >
                  {savingColumns ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CSV Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1917]/50 p-4">
          <div className="w-full max-w-xl rounded-xl border border-[#E7E2D8] bg-white p-6 shadow-lg">
            <div className="mb-4 flex items-center justify-between border-b border-[#E7E2D8] pb-3">
              <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
                CSV Dosyası İçe Aktar
              </h2>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                aria-label="Kapat"
                className="text-[#57534E] hover:text-[#1C1917]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleImportCsv} className="space-y-4">
              <div className="rounded-lg border border-[#E7E2D8] bg-[#FBF9F5] p-3 text-xs text-[#57534E]">
                Örnek format: <code className="font-mono">ADI VE SOYADI,1,2,3,4</code> başlık satırı
                ve altında öğrenci satırları.
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(e) => void handleCsvFileChange(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#D6CEBE] bg-white px-3.5 text-xs font-semibold text-[#1C1917] hover:border-[#1E3A5F]"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>Bilgisayardan CSV Seç</span>
                </button>

                <div className="flex items-center gap-2 text-xs">
                  <label htmlFor="import-class" className="font-semibold text-[#44403C]">
                    Varsayılan Şube:
                  </label>
                  <input
                    id="import-class"
                    type="text"
                    value={importClass}
                    onChange={(e) => setImportClass(e.target.value)}
                    className="h-9 w-24 rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-2.5 text-xs text-[#1C1917]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="csv-textarea" className="mb-1 block text-xs font-semibold text-[#44403C]">
                  Veya CSV İçeriğini Yapıştırın
                </label>
                <textarea
                  id="csv-textarea"
                  rows={6}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  placeholder={'ADI VE SOYADI,1,2,3,4\nALİ,+,+,,\nAHMET,+,,, '}
                  className="w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] p-3 font-mono text-xs text-[#1C1917] focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-4 text-xs text-[#44403C]">
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="import-mode"
                    checked={importMode === 'merge'}
                    onChange={() => setImportMode('merge')}
                  />
                  <span>Mevcut listeye ekle</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="import-mode"
                    checked={importMode === 'replace'}
                    onChange={() => setImportMode('replace')}
                  />
                  <span>Mevcut listeyi değiştir</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 border-t border-[#E7E2D8] pt-3">
                <button
                  type="button"
                  onClick={() => setShowImportModal(false)}
                  className="h-10 rounded-lg border border-[#D6CEBE] px-4 text-xs font-semibold text-[#57534E]"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  disabled={importing}
                  className="h-10 rounded-lg bg-[#1E3A5F] px-5 text-xs font-semibold text-white hover:bg-[#162C49] disabled:opacity-60"
                >
                  {importing ? 'Aktarılıyor...' : 'Verileri İçe Aktar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
