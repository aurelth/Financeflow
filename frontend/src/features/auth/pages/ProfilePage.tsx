import { Controller, useForm } from "react-hook-form";
import Select from "@/components/ui/Select";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Eye, EyeOff, Loader2, Lock, Settings, User, Camera, Trash2, X } from 'lucide-react'
import { useState, useEffect, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { useUserProfile, useUpdateProfile, useChangePassword, useUploadAvatar, useDeleteAvatar } from '../api/useAuth'
import TwoFactorSecurityCard from '@/features/twofactor/components/TwoFactorSecurityCard'

const preferencesSchema = z.object({
  currency: z.string().min(1).max(10),
  timezone: z.string().min(1).max(50),
  language: z.string().min(1),
});

// As mensagens de validação seguem o idioma ativo: o schema é montado com o `t` do componente
const buildPasswordSchema = (t: TFunction) =>
  z
    .object({
      currentPassword: z.string().min(1, t("validation.currentPasswordRequired")),
      newPassword: z
        .string()
        .min(8, t("validation.passwordMin"))
        .regex(/[A-Z]/, t("validation.passwordUpper"))
        .regex(/[0-9]/, t("validation.passwordNumber"))
        .regex(/[^a-zA-Z0-9]/, t("validation.passwordSymbol")),
      confirmPassword: z.string(),
    })
    .refine((d) => d.newPassword === d.confirmPassword, {
      message: t("validation.passwordsMismatch"),
      path: ["confirmPassword"],
    });

type PreferencesForm = z.infer<typeof preferencesSchema>;
type PasswordForm = z.infer<ReturnType<typeof buildPasswordSchema>>;

// Valores salvos no perfil; o texto de cada opção vem de `profile.currencies.*` e `profile.timezones.*`
const CURRENCIES = ["BRL", "USD", "EUR", "GBP"];

const TIMEZONES = [
  "America/Sao_Paulo",
  "America/Manaus",
  "America/Belem",
  "America/Fortaleza",
  "America/Recife",
  "America/New_York",
  "America/Chicago",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Paris",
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
  const passwordSchema = useMemo(() => buildPasswordSchema(t), [t]);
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
          style={{ color: "var(--ff-brand-ink)" }}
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
          <Camera size={16} style={{ color: "var(--ff-brand-ink)" }} />
          <h2
            className="font-semibold"
            style={{ color: "var(--ff-text-primary)" }}
          >
            {t("profile.avatar.title")}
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
              title={currentAvatar ? t("profile.avatar.zoomHint") : undefined}
            >
              {currentAvatar ? (
                <img
                  src={currentAvatar}
                  alt={t("profile.avatar.alt")}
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
          <div className="flex min-w-0 flex-col items-start gap-2">
            <div className="flex flex-wrap gap-2">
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
              {isUploading ? t("profile.avatar.uploading") : t("profile.avatar.change")}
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
                {isDeleting ? t("profile.avatar.removing") : t("profile.avatar.remove")}
              </button>
            )}
            </div>

            <p className="text-xs" style={{ color: "var(--ff-text-muted)" }}>
              {t("profile.avatar.hint")}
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
          <User size={16} style={{ color: "var(--ff-brand-ink)" }} />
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
            style={{ color: "var(--ff-brand-ink)" }}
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
          <Settings size={16} style={{ color: "var(--ff-brand-ink)" }} />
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
              <Controller
                name="currency"
                control={prefForm.control}
                render={({ field }) => (
                  <Select
                    id="currency"
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    options={CURRENCIES.map((c) => ({ value: c, label: t(`profile.currencies.${c}`) }))}
                  />
                )}
              />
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
              <Controller
                name="timezone"
                control={prefForm.control}
                render={({ field }) => (
                  <Select
                    id="timezone"
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    options={TIMEZONES.map((tz) => ({ value: tz, label: t(`profile.timezones.${tz.replace("/", "_")}`) }))}
                  />
                )}
              />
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
              <Controller
                name="language"
                control={prefForm.control}
                render={({ field }) => (
                  <Select
                    id="language"
                    value={field.value ?? ""}
                    onChange={field.onChange}
                    options={LANGUAGES.map((o) => ({ value: o.value, label: o.label }))}
                  />
                )}
              />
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
          <Lock size={16} style={{ color: "var(--ff-brand-ink)" }} />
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

      {/* Autenticação em dois fatores */}
      <TwoFactorSecurityCard />

      {/* Modal de zoom do avatar */}
      {showZoom && currentAvatar && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--ff-overlay)] backdrop-blur-sm"
          onClick={() => setShowZoom(false)}
        >
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <img
              src={currentAvatar}
              alt={t("profile.avatar.alt")}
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
