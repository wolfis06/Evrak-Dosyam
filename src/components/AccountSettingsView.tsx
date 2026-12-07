import {BookOpen, Check, KeyRound, Plus} from 'lucide-react';
import {useState} from 'react';
import type {FormEvent} from 'react';
import {api, setAuthToken} from '../api/client.ts';
import type {Poem, UserInfo} from '../types.ts';

interface AccountSettingsViewProps {
  user: UserInfo;
  envConfigured: boolean;
  activePoemId: string;
  allPoems: Poem[];
  onSelectPoem: (poemId: string) => Promise<void>;
  onCustomPoemAdded: (poem: Poem, activeId: string) => void;
  onUserUpdated: (user: UserInfo) => void;
}

export function AccountSettingsView({
  user,
  envConfigured,
  activePoemId,
  allPoems,
  onSelectPoem,
  onCustomPoemAdded,
  onUserUpdated,
}: AccountSettingsViewProps) {
  // Custom poem state
  const [poet, setPoet] = useState('');
  const [poemTitle, setPoemTitle] = useState('');
  const [poemLinesText, setPoemLinesText] = useState('');
  const [savingPoem, setSavingPoem] = useState(false);
  const [poemFeedback, setPoemFeedback] = useState<{type: 'ok' | 'err'; text: string} | null>(null);

  // Credentials state
  const [displayName, setDisplayName] = useState(user.displayName);
  const [newUsername, setNewUsername] = useState(user.username);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingCreds, setSavingCreds] = useState(false);
  const [credFeedback, setCredFeedback] = useState<{type: 'ok' | 'err'; text: string} | null>(null);

  const handleAddPoem = async (e: FormEvent) => {
    e.preventDefault();
    setPoemFeedback(null);
    const lines = poemLinesText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (!poet.trim() || !poemTitle.trim() || lines.length === 0) {
      setPoemFeedback({type: 'err', text: 'Şair, başlık ve en az bir mısra girilmelidir.'});
      return;
    }

    setSavingPoem(true);
    try {
      const res = await api.addCustomPoem({
        poet: poet.trim(),
        title: poemTitle.trim(),
        lines,
      });
      onCustomPoemAdded(res.poem, res.activePoemId);
      setPoet('');
      setPoemTitle('');
      setPoemLinesText('');
      setPoemFeedback({type: 'ok', text: 'Yeni şiir arka plan seçkisine eklendi ve etkinleştirildi.'});
    } catch (err) {
      setPoemFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Şiir eklenemedi.',
      });
    } finally {
      setSavingPoem(false);
    }
  };

  const handleSaveCreds = async (e: FormEvent) => {
    e.preventDefault();
    setCredFeedback(null);
    if (!currentPassword) {
      setCredFeedback({type: 'err', text: 'Değişiklik için mevcut şifrenizi girin.'});
      return;
    }
    setSavingCreds(true);
    try {
      const res = await api.updateCredentials({
        currentPassword,
        newUsername: newUsername.trim(),
        displayName: displayName.trim(),
        newPassword: newPassword || undefined,
      });
      setAuthToken(res.token);
      onUserUpdated(res.user);
      setCurrentPassword('');
      setNewPassword('');
      setCredFeedback({type: 'ok', text: 'Giriş ve profil bilgileriniz güncellendi.'});
    } catch (err) {
      setCredFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Bilgiler güncellenemedi.',
      });
    } finally {
      setSavingCreds(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-[#E7E2D8] bg-white p-6">
        <p className="text-xs font-semibold tracking-widest text-[#1E3A5F]">
          PORTAL VE EDEBİ ARKA PLAN AYARLARI
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight text-[#1C1917]">
          Şiir Seçkisi ve Hesap Yönetimi
        </h1>
      </section>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* Background Poem Selector & Custom Poem Creator */}
        <section className="space-y-5 rounded-xl border border-[#E7E2D8] bg-white p-6 lg:col-span-7">
          <div className="flex items-center gap-2 border-b border-[#E7E2D8] pb-3">
            <BookOpen className="h-5 w-5 text-[#1E3A5F]" aria-hidden="true" />
            <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
              Arka Plan Şiir Mısraları
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {allPoems.map((p) => {
              const active = p.id === activePoemId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => void onSelectPoem(p.id)}
                  className={`flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors ${
                    active
                      ? 'border-[#1E3A5F] bg-[#1E3A5F]/5'
                      : 'border-[#E7E2D8] bg-[#FBF9F5] hover:border-[#D6CEBE]'
                  }`}
                >
                  <span className="text-xs font-semibold text-[#1E3A5F]">{p.poet}</span>
                  <span className="mt-0.5 font-serif text-lg font-semibold text-[#1C1917]">
                    {p.title}
                  </span>
                  <span className="mt-1 line-clamp-1 font-serif text-xs italic text-[#57534E]">
                    {p.lines[0]}
                  </span>
                </button>
              );
            })}
          </div>

          <form onSubmit={handleAddPoem} className="space-y-3 border-t border-[#E7E2D8] pt-5">
            <h3 className="text-sm font-semibold text-[#1C1917]">Kendi Şiirinizi / Mısralarınızı Ekleyin</h3>
            {poemFeedback && (
              <p
                className={`text-xs font-medium ${
                  poemFeedback.type === 'ok' ? 'text-emerald-800' : 'text-red-700'
                }`}
              >
                {poemFeedback.text}
              </p>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="custom-poet" className="mb-1 block text-xs font-semibold text-[#44403C]">
                  Şair Adı
                </label>
                <input
                  id="custom-poet"
                  type="text"
                  value={poet}
                  onChange={(e) => setPoet(e.target.value)}
                  placeholder="Örn. Nâzım Hikmet"
                  className="h-10 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 text-sm text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="custom-title" className="mb-1 block text-xs font-semibold text-[#44403C]">
                  Şiir Başlığı
                </label>
                <input
                  id="custom-title"
                  type="text"
                  value={poemTitle}
                  onChange={(e) => setPoemTitle(e.target.value)}
                  placeholder="Örn. Ceviz Ağacı"
                  className="h-10 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 text-sm text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="custom-lines" className="mb-1 block text-xs font-semibold text-[#44403C]">
                Mısralar (Her satıra bir mısra yazın)
              </label>
              <textarea
                id="custom-lines"
                rows={4}
                value={poemLinesText}
                onChange={(e) => setPoemLinesText(e.target.value)}
                placeholder={'Başım köpük köpük bulut,\niçim dışım deniz...'}
                className="w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] p-3 font-serif text-sm text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={savingPoem}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#1E3A5F] px-5 text-xs font-semibold text-white hover:bg-[#162C49] disabled:opacity-60"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>{savingPoem ? 'Ekleniyor...' : 'Şiiri Ekle ve Arka Planda Kullan'}</span>
            </button>
          </form>
        </section>

        {/* Account Security Settings */}
        <section className="space-y-4 rounded-xl border border-[#E7E2D8] bg-white p-6 lg:col-span-5">
          <div className="flex items-center gap-2 border-b border-[#E7E2D8] pb-3">
            <KeyRound className="h-5 w-5 text-[#1E3A5F]" aria-hidden="true" />
            <h2 className="font-serif text-2xl font-semibold text-[#1C1917]">
              Öğretmen Giriş Bilgileri
            </h2>
          </div>

          {envConfigured && (
            <div className="rounded-lg border border-[#E7E2D8] bg-[#FBF9F5] p-4 text-xs leading-relaxed text-[#57534E]">
              Kullanıcı adı ve şifre şu anda Secrets (<code className="font-mono">TEACHER_USERNAME</code> /{' '}
              <code className="font-mono">TEACHER_PASSWORD</code>) ile yönetiliyor. Kullanıcı adı
              veya şifreyi değiştirmek için Secrets panelini güncelleyebilir ya da{' '}
              <code className="font-mono">TEACHER_PASSWORD</code> değerini kaldırıp uygulama içi
              hesaba geçebilirsiniz. Aşağıdan görünen adınızı güncelleyebilirsiniz.
            </div>
          )}

          <form onSubmit={handleSaveCreds} className="space-y-3.5">
            {credFeedback && (
              <div
                className={`rounded-lg border px-3 py-2.5 text-xs font-medium ${
                  credFeedback.type === 'ok'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-red-200 bg-red-50 text-red-900'
                }`}
              >
                {credFeedback.text}
              </div>
            )}

            <div>
              <label htmlFor="acc-display" className="mb-1 block text-xs font-semibold text-[#44403C]">
                Görünen Ad / Ünvan
              </label>
              <input
                id="acc-display"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 text-sm text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>

            {!envConfigured && (
              <div>
                <label htmlFor="acc-username" className="mb-1 block text-xs font-semibold text-[#44403C]">
                  Kullanıcı Adı
                </label>
                <input
                  id="acc-username"
                  type="text"
                  required
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="h-10 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 text-sm text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
                />
              </div>
            )}

            <div>
              <label htmlFor="acc-current" className="mb-1 block text-xs font-semibold text-[#44403C]">
                Mevcut Şifre (Doğrulama İçin Zorunlu)
              </label>
              <input
                id="acc-current"
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="h-10 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 text-sm text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
              />
            </div>

            {!envConfigured && (
              <div>
                <label htmlFor="acc-new-pass" className="mb-1 block text-xs font-semibold text-[#44403C]">
                  Yeni Şifre (Değiştirmek istemiyorsanız boş bırakın)
                </label>
                <input
                  id="acc-new-pass"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="En az 6 karakter"
                  className="h-10 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3 text-sm text-[#1C1917] focus:border-[#1E3A5F] focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={savingCreds}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-[#1E3A5F] px-4 text-xs font-semibold text-white hover:bg-[#162C49] disabled:opacity-60"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>{savingCreds ? 'Güncelleniyor...' : 'Bilgileri Güncelle'}</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
