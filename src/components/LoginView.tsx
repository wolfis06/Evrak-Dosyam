import {Eye, EyeOff, KeyRound, Lock, UserCheck} from 'lucide-react';
import {useEffect, useState} from 'react';
import type {FormEvent} from 'react';
import {api, setAuthToken} from '../api/client.ts';
import literaryDeskImg from '../assets/images/literary_desk_study_1796652656142.jpg';
import type {Poem, UserInfo} from '../types.ts';
import {PoetryBackdrop} from './PoetryBackdrop.tsx';

interface LoginViewProps {
  initialized: boolean;
  envConfigured: boolean;
  envUsernameHint: string | null;
  checkingStatus: boolean;
  poem: Poem;
  allPoems: Poem[];
  onAuthenticated: (user: UserInfo) => void;
}

export function LoginView({
  initialized,
  envConfigured,
  envUsernameHint,
  checkingStatus,
  poem,
  allPoems,
  onAuthenticated,
}: LoginViewProps) {
  const [now, setNow] = useState(() => new Date());
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!initialized) {
      if (username.trim().length < 3) {
        setError('Kullanıcı adı en az 3 karakter olmalıdır.');
        return;
      }
      if (password.length < 6) {
        setError('Şifre en az 6 karakter olmalıdır.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Girdiğiniz şifreler eşleşmiyor.');
        return;
      }
      setSubmitting(true);
      try {
        const res = await api.setupAccount({
          username: username.trim(),
          password,
          displayName: displayName.trim() || 'Türk Dili ve Edebiyatı Öğretmeni',
        });
        setAuthToken(res.token);
        onAuthenticated(res.user);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Hesap oluşturulamadı.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!username.trim() || !password) {
      setError('Kullanıcı adı ve şifre alanlarını doldurun.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.login({
        username: username.trim(),
        password,
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Giriş yapılamadı.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden">
      <PoetryBackdrop poem={poem} allPoems={allPoems} />

      <main className="relative z-10 mx-auto flex min-h-screen max-w-[1280px] items-center justify-center px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid w-full grid-cols-1 items-stretch overflow-hidden rounded-2xl border border-[#E7E2D8] bg-white shadow-sm lg:grid-cols-12">
          {/* Left Literary Showcase Panel */}
          <section className="relative flex flex-col justify-between overflow-hidden bg-[#1C1917] text-white lg:col-span-6">
            {!imageFailed ? (
              <img
                src={literaryDeskImg}
                alt="Türk Dili ve Edebiyatı çalışma masasında açık şiir antolojisi ve dolma kalem"
                referrerPolicy="no-referrer"
                onError={() => setImageFailed(true)}
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-[#1E3A5F] via-[#1C1917] to-[#292524]" />
            )}

            {/* Measured contrast scrim for WCAG AA legibility */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#1C1917]/95 via-[#1C1917]/60 to-[#1C1917]/40" />

            <div className="relative z-10 flex items-center justify-between gap-4 border-b border-white/15 px-8 py-6">
              <div>
                <p className="text-xs font-medium tracking-widest text-white/75">
                  TÜRK DİLİ VE EDEBİYATI
                </p>
                <h1 className="font-serif text-3xl font-semibold tracking-tight text-white">
                  Mısra Portalı
                </h1>
              </div>
              <div className="text-right">
                <p className="font-mono text-xl font-medium tracking-tight text-white tabular-nums">
                  {formattedTime}
                </p>
                <p className="text-xs text-white/75">{formattedDate}</p>
              </div>
            </div>

            <div className="relative z-10 space-y-6 px-8 py-10">
              <div className="space-y-2 border-t border-b border-white/20 py-5">
                <p className="font-serif text-2xl italic leading-snug text-white">
                  “{poem.lines.slice(0, 2).join(' ')}”
                </p>
                <p className="text-xs font-medium tracking-wider text-white/80">
                  {poem.poet} · {poem.title}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-4 text-xs text-white/80">
                <div>
                  <p className="font-semibold text-white">Öğrenci Takip</p>
                  <p className="mt-0.5 text-white/70">Veri işleme ve CSV aktarımı</p>
                </div>
                <div>
                  <p className="font-semibold text-white">Paylaşım & Arşiv</p>
                  <p className="mt-0.5 text-white/70">Yapay zeka ve görsel klasörü</p>
                </div>
                <div>
                  <p className="font-semibold text-white">Saat & Takvim</p>
                  <p className="mt-0.5 text-white/70">Günlük ders planlayıcı</p>
                </div>
              </div>
            </div>
          </section>

          {/* Right Authentication Card */}
          <section className="flex flex-col justify-center bg-white p-8 sm:p-12 lg:col-span-6">
            {checkingStatus ? (
              <div className="space-y-4">
                <div className="h-7 w-48 animate-pulse rounded bg-[#F3EFE6]" />
                <div className="h-4 w-72 animate-pulse rounded bg-[#F3EFE6]" />
                <div className="h-11 w-full animate-pulse rounded-lg bg-[#F3EFE6]" />
                <div className="h-11 w-full animate-pulse rounded-lg bg-[#F3EFE6]" />
              </div>
            ) : (
              <div className="mx-auto w-full max-w-md space-y-6">
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-[#1E3A5F]">
                    {initialized ? (
                      <>
                        <Lock className="h-4 w-4" aria-hidden="true" />
                        <span>Güvenli Öğretmen Girişi</span>
                      </>
                    ) : (
                      <>
                        <UserCheck className="h-4 w-4" aria-hidden="true" />
                        <span>İlk Kurulum · Öğretmen Hesabı</span>
                      </>
                    )}
                  </div>
                  <h2 className="font-serif text-3xl font-semibold tracking-tight text-[#1C1917] [text-wrap:balance]">
                    {initialized ? 'Çalışma Masanıza Hoş Geldiniz' : 'Öğretmen Hesabınızı Oluşturun'}
                  </h2>
                  <p className="text-sm leading-relaxed text-[#57534E]">
                    {initialized
                      ? 'Öğrenci takip çizelgelerinize, bağlantılı arşivlerinize ve ders takviminize erişmek için giriş yapın.'
                      : 'Portalınıza özel kullanıcı adı ve şifre belirleyin. Bu bilgiler sunucuda şifrelenerek saklanır.'}
                  </p>
                </div>

                {envConfigured && (
                  <div className="space-y-2 rounded-lg border border-[#E7E2D8] bg-[#FBF9F5] px-4 py-3 text-xs leading-relaxed text-[#57534E]">
                    {envUsernameHint ? (
                      <>
                        <p>
                          Ortam şifresi tanımlı; kullanıcı adı belirtilmediği için varsayılan
                          kullanıcı adı <strong className="font-mono text-[#1C1917]">{envUsernameHint}</strong>{' '}
                          olarak aktiftir.
                        </p>
                        <button
                          type="button"
                          onClick={() => setUsername(envUsernameHint)}
                          className="font-semibold text-[#1E3A5F] hover:underline"
                        >
                          Kullanıcı adına &ldquo;{envUsernameHint}&rdquo; yaz
                        </button>
                      </>
                    ) : (
                      <p>
                        Giriş bilgileri ortam ayarları (<code className="font-mono">TEACHER_USERNAME</code> /{' '}
                        <code className="font-mono">TEACHER_PASSWORD</code>) üzerinden tanımlanmıştır.
                      </p>
                    )}
                  </div>
                )}

                {error && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
                  >
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                  {!initialized && (
                    <div>
                      <label
                        htmlFor="login-display-name"
                        className="mb-1.5 block text-xs font-semibold text-[#44403C]"
                      >
                        Adınız Soyadınız / Ünvanınız
                      </label>
                      <input
                        id="login-display-name"
                        type="text"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Örn. Türk Dili ve Edebiyatı Öğretmeni"
                        className="h-11 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="login-username"
                      className="mb-1.5 block text-xs font-semibold text-[#44403C]"
                    >
                      Kullanıcı Adı
                    </label>
                    <input
                      id="login-username"
                      type="text"
                      autoComplete="username"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Kullanıcı adınızı yazın"
                      className="h-11 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="login-password"
                      className="mb-1.5 block text-xs font-semibold text-[#44403C]"
                    >
                      Şifre
                    </label>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete={initialized ? 'current-password' : 'new-password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={initialized ? 'Şifrenizi girin' : 'En az 6 karakter şifre'}
                        className="h-11 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] pl-3.5 pr-11 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
                        className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-[#57534E] hover:text-[#1C1917]"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  {!initialized && (
                    <div>
                      <label
                        htmlFor="login-confirm-password"
                        className="mb-1.5 block text-xs font-semibold text-[#44403C]"
                      >
                        Şifre Tekrar
                      </label>
                      <input
                        id="login-confirm-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Şifrenizi doğrulayın"
                        className="h-11 w-full rounded-lg border border-[#D6CEBE] bg-[#FBF9F5] px-3.5 text-sm text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#1E3A5F] focus:bg-white focus:outline-none"
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#1E3A5F] px-5 text-sm font-semibold text-white transition-colors duration-150 hover:bg-[#162C49] disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A5F]"
                  >
                    <KeyRound className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {submitting
                        ? 'Lütfen bekleyin...'
                        : initialized
                          ? 'Giriş Yap'
                          : 'Hesabı Oluştur ve Başla'}
                    </span>
                  </button>
                </form>

                {initialized && (
                  <div className="border-t border-[#E7E2D8] pt-4 text-xs text-[#57534E]">
                    <button
                      type="button"
                      onClick={() => setShowHelp((prev) => !prev)}
                      className="font-semibold text-[#1E3A5F] hover:underline"
                    >
                      {showHelp ? 'Yardımı gizle' : 'Giriş yapamıyor musunuz?'}
                    </button>
                    {showHelp && (
                      <div className="mt-2 space-y-1.5 rounded-lg border border-[#E7E2D8] bg-[#FBF9F5] p-3 leading-relaxed">
                        {envConfigured ? (
                          <>
                            <p>
                              Şifrenizi Secrets panelindeki{' '}
                              <code className="font-mono">TEACHER_PASSWORD</code> alanından
                              güncelleyebilirsiniz. Kullanıcı adı alanı boşsa{' '}
                              <code className="font-mono">ogretmen</code> kullanın.
                            </p>
                            <p>
                              Kullanıcı adı ve şifreyi uygulama içinden yönetmek isterseniz
                              Secrets panelinden <code className="font-mono">TEACHER_PASSWORD</code>{' '}
                              değerini silip sayfayı yenileyin; ilk kurulum ekranı açılacaktır.
                            </p>
                          </>
                        ) : (
                          <p>
                            Kayıtlı kullanıcı adınız veya şifrenizle giriş yapamıyorsanız, Secrets
                            paneline <code className="font-mono">TEACHER_USERNAME</code> ve{' '}
                            <code className="font-mono">TEACHER_PASSWORD</code> ekleyerek yeni bir
                            giriş bilgisi tanımlayabilirsiniz.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
