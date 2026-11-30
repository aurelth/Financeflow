import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, Loader2, Lock, Settings, User, Camera, Trash2, X } from 'lucide-react'
import { useState, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useUserProfile, useUpdateProfile, useChangePassword, useUploadAvatar, useDeleteAvatar } from '../api/useAuth'

const preferencesSchema = z.object({
  currency: z.string().min(1).max(10),
  timezone: z.string().min(1).max(50),
  language: z.string().min(1),
});

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Senha atual é obrigatória"),
    newPassword: z
      .string()
      .min(8, "Mínimo 8 caracteres")
      .regex(/[A-Z]/, "Deve ter pelo menos uma maiúscula")
      .regex(/[0-9]/, "Deve ter pelo menos um número")
      .regex(/[^a-zA-Z0-9]/, "Deve ter pelo menos um símbolo"),
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "As senhas não coincidem",
    path: ["confirmPassword"],
  });

type PreferencesForm = z.infer<typeof preferencesSchema>;
type PasswordForm = z.infer<typeof passwordSchema>;

const CURRENCIES = [
  { value: "BRL", label: "Real Brasileiro (BRL)" },
  { value: "USD", label: "Dólar Americano (USD)" },
  { value: "EUR", label: "Euro (EUR)" },
  { value: "GBP", label: "Libra Esterlina (GBP)" },
];

const TIMEZONES = [
  { value: "America/Sao_Paulo", label: "Brasília (GMT-3)" },
  { value: "America/Manaus", label: "Manaus (GMT-4)" },
  { value: "America/Belem", label: "Belém (GMT-3)" },
  { value: "America/Fortaleza", label: "Fortaleza (GMT-3)" },
  { value: "America/Recife", label: "Recife (GMT-3)" },
  { value: "America/New_York", label: "Nova York (GMT-5)" },
  { value: "America/Chicago", label: "Chicago (GMT-6)" },
  { value: "America/Los_Angeles", label: "Los Angeles (GMT-8)" },
  { value: "Europe/London", label: "Londres (GMT+0)" },
  { value: "Europe/Paris", label: "Paris (GMT+1)" },
];

const LANGUAGES = [
  { value: "pt-BR", label: "Português (Brasil)" },
  { value: "en-US", label: "English (US)" },
  { value: "es-ES", label: "Español" },
  { value: "fr-FR", label: "Français" },
];

const inputStyle: React.CSSProperties = {
  width: "100%",
  background: "var(--ff-bg-elevated)",
  border: "1px solid var(--ff-border)",
  borderRadius: "10px",
  padding: "9px 14px",
  color: "var(--ff-text-primary)",
  fontSize: "14px",
  outline: "none",
  transition: "border-color 0.15s",
};

const readonlyStyle: React.CSSProperties = {
  ...inputStyle,
  cursor: "default",
  color: "var(--ff-text-secondary)",
  overflowWrap: "anywhere",
};

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: "11px",
  fontWeight: 500,
  textTransform: "uppercase",
  letterSpacing: "0.06em",
  color: "var(--ff-text-muted)",
  marginBottom: "4px",
};

function onHoverEnterBtnEmerald(e: React.MouseEvent<HTMLButtonElement>) {
  e.currentTarget.style.background = "var(--ff-brand-hover)";
}
function onHoverLeaveBtnEmerald(e: React.MouseEvent<HTMLButtonElement>) {
  e.currentTarget.style.background = "var(--ff-brand)";
}
function onHoverEnterTextPrimary(e: React.MouseEvent<HTMLButtonElement>) {
  e.currentTarget.style.color = "var(--ff-text-primary)";
}
function onHoverLeaveTextMuted(e: React.MouseEvent<HTMLButtonElement>) {
  e.currentTarget.style.color = "var(--ff-text-muted)";
}
function onFocusEmerald(
  e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>,
) {
  e.currentTarget.style.borderColor = "var(--ff-brand)";
}
function onBlurBorder(
  e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>,
) {
  e.currentTarget.style.borderColor = "var(--ff-border)";
}

export default function ProfilePage() {
  const { t } = useTranslation("auth");
  const { data: profile, isLoading } = useUserProfile();
  const { mutate: updateProfile, isPending: isUpdating } = useUpdateProfile();
  const { mutate: changePassword, isPending: isChanging } = useChangePassword();
  const { mutate: uploadAvatar, isPending: isUploading } = useUploadAvatar();
  const { mutate: deleteAvatar, isPending: isDeleting } = useDeleteAvatar();

  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [showZoom, setShowZoom] = useState(false);

  const avatarInputRef = useRef<HTMLInputElement>(null);

  const prefForm = useForm<PreferencesForm>({
    resolver: zodResolver(preferencesSchema),
  });
  const passForm = useForm<PasswordForm>({
    resolver: zodResolver(passwordSchema),
  });

  useEffect(() => {
    if (profile)
      prefForm.reset({
        currency: profile.currency,
        timezone: profile.timezone,
        language: profile.language ?? "pt-BR",
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  const genderLabel = (g: string) =>
    g === "Male"
      ? t("register.genderMale")
      : g === "Female"
        ? t("register.genderFemale")
        : "—";

  function handleAvatarChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (ev) => setAvatarPreview(ev.target?.result as string);
    reader.readAsDataURL(file);

    uploadAvatar(file, {
      onError: () => setAvatarPreview(null),
    });
  }

  function handleDeleteAvatar() {
    deleteAvatar(undefined, {
      onSuccess: () => setAvatarPreview(null),
    });
  }

  const avatarBaseUrl = import.meta.env.VITE_API_URL ?? "";
  const currentAvatar =
    avatarPreview ??
    (profile?.avatarUrl
      ? `${avatarBaseUrl}/uploads/avatars/${profile.avatarUrl}`
      : null);

  const initials = profile?.name
    ? profile.name
        .split(" ")
        .slice(0, 2)
        .map((n) => n[0])
        .join("")
        .toUpperCase()
    : "?";

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2
          size={24}
          className="animate-spin"
          style={{ color: "var(--ff-brand)" }}
        />
      </div>
    );
  }

  const prefErrors = prefForm.formState.errors;
  const passErrors = passForm.formState.errors;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1
          className="text-2xl font-bold"
          style={{ color: "var(--ff-text-primary)" }}
        >
          {t("profile.title")}
        </h1>
        <p className="text-sm mt-1" style={{ color: "var(--ff-text-muted)" }}>
          {t("profile.subtitle")}
        </p>
      </div>

      {/* Avatar */}
      <div
        className="rounded-2xl p-6"
        style={{
          background: "var(--ff-bg-card)",
          border: "1px solid var(--ff-border)",
        }}
      >
        <div className="flex items-center gap-2 mb-5">
          <Camera size={16} style={{ color: "var(--ff-brand)" }} />
          <h2
            className="font-semibold"
            style={{ color: "var(--ff-text-primary)" }}
          >
            Foto de perfil
          </h2>
        </div>

        <div className="flex items-center gap-6">
          {/* Avatar com zoom */}
          <div className="relative flex-shrink-0">
            <div
              className="w-20 h-20 rounded-full overflow-hidden flex items-center justify-center text-xl font-bold"
              style={{
                background: currentAvatar ? "transparent" : "var(--ff-brand)",
                color: "var(--ff-on-brand)",
                border: "2px solid var(--ff-border)",
                cursor: currentAvatar ? "pointer" : "default",
              }}
              onClick={() => currentAvatar && setShowZoom(true)}
              title={currentAvatar ? "Clique para ampliar" : undefined}
            >
              {currentAvatar ? (
                <img
                  src={currentAvatar}
                  alt="Avatar"
                  className="w-full h-full object-cover"
                />
              ) : (
                initials
              )}
            </div>
            {(isUploading || isDeleting) && (
              <div className="absolute inset-0 rounded-full flex items-center justify-center bg-black/50">
                <Loader2 size={20} className="animate-spin text-white" />
              </div>
            )}
          </div>

          {/* Ações */}
          <div className="flex flex-col gap-2">
            <button
              onClick={() => avatarInputRef.current?.click()}
              disabled={isUploading || isDeleting}
              className="flex items-center gap-2 px-4 h-9 rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
              style={{
                background: "var(--ff-brand)",
                color: "var(--ff-on-brand)",
              }}
              onMouseEnter={onHoverEnterBtnEmerald}
              onMouseLeave={onHoverLeaveBtnEmerald}
            >
              <Camera size={14} />
              {isUploading ? "Enviando..." : "Alterar foto"}
            </button>

            {(currentAvatar || profile?.avatarUrl) && (
              <button
                onClick={handleDeleteAvatar}
                disabled={isUploading || isDeleting}
                className="flex items-center gap-2 px-4 h-9 rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
                style={{
                  border: "1px solid var(--ff-border)",
                  color: "var(--ff-expense)",
                }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.background = "color-mix(in srgb, var(--ff-expense) 8%, transparent)")
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.background = "transparent")
                }
              >
                <Trash2 size={14} />
                {isDeleting ? "Removendo..." : "Remover foto"}
              </button>
            )}

            <p className="text-xs" style={{ color: "var(--ff-text-muted)" }}>
              JPEG, PNG ou WebP. Máximo 5MB. Redimensionado para 256×256px.
            </p>
          </div>
        </div>

        <input
          ref={avatarInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleAvatarChange}
          className="hidden"
        />
      </div>

      {/* Dados pessoais */}
      <div
        className="rounded-2xl p-6"
        style={{
          background: "var(--ff-bg-card)",
          border: "1px solid var(--ff-border)",
        }}
      >
        <div className="flex items-center gap-2 mb-5">
          <User size={16} style={{ color: "var(--ff-brand)" }} />
          <h2
            className="font-semibold"
            style={{ color: "var(--ff-text-primary)" }}
          >
            {t("profile.identity")}
          </h2>
        </div>

        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1 min-w-0">
              <label style={labelStyle}>{t("profile.name")}</label>
              <div style={readonlyStyle}>{profile?.name ?? "—"}</div>
            </div>
            <div className="space-y-1 min-w-0">
              <label style={labelStyle}>{t("profile.email")}</label>
              <div style={readonlyStyle}>{profile?.email ?? "—"}</div>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1 min-w-0">
              <label style={labelStyle}>{t("profile.cpf")}</label>
              <div style={readonlyStyle}>{profile?.cpf || "—"}</div>
            </div>
            <div className="space-y-1 min-w-0">
              <label style={labelStyle}>{t("profile.gender")}</label>
              <div style={readonlyStyle}>
                {genderLabel(profile?.gender ?? "")}
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs mt-4" style={{ color: "var(--ff-text-muted)" }}>
          Para alterar seu nome, envie um email para{" "}
          <a
            href="mailto:contato@financeflowapp.io"
            className="transition-opacity hover:opacity-75"
            style={{ color: "var(--ff-brand)" }}
          >
            contato@financeflowapp.io
          </a>
        </p>
      </div>

      {/* Preferências */}
      <div
        className="rounded-2xl p-6"
        style={{
          background: "var(--ff-bg-card)",
          border: "1px solid var(--ff-border)",
        }}
      >
        <div className="flex items-center gap-2 mb-5">
          <Settings size={16} style={{ color: "var(--ff-brand)" }} />
          <h2
            className="font-semibold"
            style={{ color: "var(--ff-text-primary)" }}
          >
            {t("profile.preferences")}
          </h2>
        </div>

        <form
          onSubmit={prefForm.handleSubmit((d) => updateProfile(d))}
          className="space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1 min-w-0">
              <label htmlFor="currency" style={labelStyle}>
                {t("profile.currency")}
              </label>
              <select
                id="currency"
                {...prefForm.register("currency")}
                style={inputStyle}
                onFocus={onFocusEmerald}
                onBlur={onBlurBorder}
              >
                {CURRENCIES.map((c) => (
                  <option
                    key={c.value}
                    value={c.value}
                    style={{ background: "var(--ff-bg-card)" }}
                  >
                    {c.label}
                  </option>
                ))}
              </select>
              {prefErrors.currency && (
                <p className="text-xs" style={{ color: "var(--ff-expense)" }}>
                  {prefErrors.currency?.message}
                </p>
              )}
            </div>

            <div className="space-y-1 min-w-0">
              <label htmlFor="timezone" style={labelStyle}>
                {t("profile.timezone")}
              </label>
              <select
                id="timezone"
                {...prefForm.register("timezone")}
                style={inputStyle}
                onFocus={onFocusEmerald}
                onBlur={onBlurBorder}
              >
                {TIMEZONES.map((tz) => (
                  <option
                    key={tz.value}
                    value={tz.value}
                    style={{ background: "var(--ff-bg-card)" }}
                  >
                    {tz.label}
                  </option>
                ))}
              </select>
              {prefErrors.timezone && (
                <p className="text-xs" style={{ color: "var(--ff-expense)" }}>
                  {prefErrors.timezone?.message}
                </p>
              )}
            </div>

            <div className="space-y-1 min-w-0">
              <label htmlFor="language" style={labelStyle}>
                {t("profile.language")}
              </label>
              <select
                id="language"
                {...prefForm.register("language")}
                style={inputStyle}
                onFocus={onFocusEmerald}
                onBlur={onBlurBorder}
              >
                {LANGUAGES.map((l) => (
                  <option
                    key={l.value}
                    value={l.value}
                    style={{ background: "var(--ff-bg-card)" }}
                  >
                    {l.label}
                  </option>
                ))}
              </select>
              {prefErrors.language && (
                <p className="text-xs" style={{ color: "var(--ff-expense)" }}>
                  {prefErrors.language?.message}
                </p>
              )}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isUpdating}
              className="px-6 h-10 rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
              style={{
                background: "var(--ff-brand)",
                color: "var(--ff-on-brand)",
              }}
              onMouseEnter={isUpdating ? undefined : onHoverEnterBtnEmerald}
              onMouseLeave={isUpdating ? undefined : onHoverLeaveBtnEmerald}
            >
              {isUpdating
                ? t("common:actions.loading")
                : t("profile.savePreferences")}
            </button>
          </div>
        </form>
      </div>

      {/* Alterar senha */}
      <div
        className="rounded-2xl p-6"
        style={{
          background: "var(--ff-bg-card)",
          border: "1px solid var(--ff-border)",
        }}
      >
        <div className="flex items-center gap-2 mb-5">
          <Lock size={16} style={{ color: "var(--ff-brand)" }} />
          <h2
            className="font-semibold"
            style={{ color: "var(--ff-text-primary)" }}
          >
            {t("profile.security")}
          </h2>
        </div>

        <form
          onSubmit={passForm.handleSubmit((d) =>
            changePassword(d, { onSuccess: () => passForm.reset() }),
          )}
          className="space-y-4"
        >
          <div className="space-y-1 min-w-0">
            <label htmlFor="currentPassword" style={labelStyle}>
              {t("profile.currentPassword")}
            </label>
            <div className="relative">
              <input
                id="currentPassword"
                type={showCurrent ? "text" : "password"}
                placeholder="••••••••"
                autoComplete="current-password"
                {...passForm.register("currentPassword")}
                style={{ ...inputStyle, paddingRight: "44px" }}
                onFocus={onFocusEmerald}
                onBlur={onBlurBorder}
              />
              <button
                type="button"
                onClick={() => setShowCurrent((p) => !p)}
                className="absolute right-3 top-1/2 -translate-y-1/2 transition-colors"
                style={{ color: "var(--ff-text-muted)" }}
                onMouseEnter={onHoverEnterTextPrimary}
                onMouseLeave={onHoverLeaveTextMuted}
              >
                {showCurrent ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
            {passErrors.currentPassword && (
              <p className="text-xs" style={{ color: "var(--ff-expense)" }}>
                {passErrors.currentPassword?.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1 min-w-0">
              <label htmlFor="newPassword" style={labelStyle}>
                {t("profile.newPassword")}
              </label>
              <div className="relative">
                <input
                  id="newPassword"
                  type={showNew ? "text" : "password"}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  {...passForm.register("newPassword")}
                  style={{ ...inputStyle, paddingRight: "44px" }}
                  onFocus={onFocusEmerald}
                  onBlur={onBlurBorder}
                />
                <button
                  type="button"
                  onClick={() => setShowNew((p) => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 transition-colors"
                  style={{ color: "var(--ff-text-muted)" }}
                  onMouseEnter={onHoverEnterTextPrimary}
                  onMouseLeave={onHoverLeaveTextMuted}
                >
                  {showNew ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
              {passErrors.newPassword && (
                <p className="text-xs" style={{ color: "var(--ff-expense)" }}>
                  {passErrors.newPassword?.message}
                </p>
              )}
            </div>

            <div className="space-y-1 min-w-0">
              <label htmlFor="confirmPassword" style={labelStyle}>
                {t("profile.confirmPassword")}
              </label>
              <div className="relative">
                <input
                  id="confirmPassword"
                  type={showConfirm ? "text" : "password"}
                  placeholder="••••••••"
                  autoComplete="new-password"
                  {...passForm.register("confirmPassword")}
                  style={{ ...inputStyle, paddingRight: "44px" }}
                  onFocus={onFocusEmerald}
                  onBlur={onBlurBorder}
                />
                <button
                  type="button"
                  onClick={() => setShowConfirm((p) => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 transition-colors"
                  style={{ color: "var(--ff-text-muted)" }}
                  onMouseEnter={onHoverEnterTextPrimary}
                  onMouseLeave={onHoverLeaveTextMuted}
                >
                  {showConfirm ? <EyeOff size={14} /> : <Eye size={14} />}
                </button>
              </div>
              {passErrors.confirmPassword && (
                <p className="text-xs" style={{ color: "var(--ff-expense)" }}>
                  {passErrors.confirmPassword?.message}
                </p>
              )}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isChanging}
              className="px-6 h-10 rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
              style={{
                background: "var(--ff-brand)",
                color: "var(--ff-on-brand)",
              }}
              onMouseEnter={isChanging ? undefined : onHoverEnterBtnEmerald}
              onMouseLeave={isChanging ? undefined : onHoverLeaveBtnEmerald}
            >
              {isChanging
                ? t("common:actions.loading")
                : t("profile.changePassword")}
            </button>
          </div>
        </form>
      </div>

      {/* Modal de zoom do avatar */}
      {showZoom && currentAvatar && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--ff-overlay)] backdrop-blur-sm"
          onClick={() => setShowZoom(false)}
        >
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <img
              src={currentAvatar}
              alt="Avatar"
              className="rounded-2xl shadow-[var(--ff-shadow-pop)]"
              style={{
                maxWidth: "80vw",
                maxHeight: "80dvh",
                objectFit: "contain",
              }}
            />
            <button
              onClick={() => setShowZoom(false)}
              className="absolute top-3 right-3 p-1.5 rounded-lg transition-all"
              style={{ background: "rgba(0,0,0,0.5)", color: "white" }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.background = "rgba(0,0,0,0.8)")
              }
              onMouseLeave={(e) =>
                (e.currentTarget.style.background = "rgba(0,0,0,0.5)")
              }
            >
              <X size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
