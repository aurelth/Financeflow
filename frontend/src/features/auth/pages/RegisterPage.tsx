import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link } from "react-router-dom";
import { Eye, EyeOff, Loader2, Check, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import Select from "@/components/ui/Select";
import { useRegister } from "../api/useAuth";

const isValidCpf = (cpf: string): boolean => {
  const digits = cpf.replace(/\D/g, "");
  if (digits.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(digits)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += parseInt(digits[i]) * (10 - i);
  let remainder = sum % 11;
  const first = remainder < 2 ? 0 : 11 - remainder;
  if (first !== parseInt(digits[9])) return false;
  sum = 0;
  for (let i = 0; i < 10; i++) sum += parseInt(digits[i]) * (11 - i);
  remainder = sum % 11;
  const second = remainder < 2 ? 0 : 11 - remainder;
  return second === parseInt(digits[10]);
};

const maskCpf = (value: string): string => {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `${digits.slice(0, 3)}.${digits.slice(3)}`;
  if (digits.length <= 9)
    return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6)}`;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
};

// As mensagens de validação seguem o idioma ativo: o schema é montado com o `t` do componente
const buildSchema = (t: TFunction) =>
  z
    .object({
      name: z.string().min(2, t("validation.nameMin")).max(100),
      cpf: z
        .string()
        .regex(/^\d{3}\.\d{3}\.\d{3}-\d{2}$/, t("validation.cpfFormat"))
        .refine(isValidCpf, t("validation.cpfInvalid")),
      gender: z.enum(["Male", "Female"]),
      email: z.string().email(t("validation.emailInvalid")),
      password: z
        .string()
        .min(8, t("validation.passwordMin"))
        .regex(/[A-Z]/, t("validation.passwordUpper"))
        .regex(/[0-9]/, t("validation.passwordNumber"))
        .regex(/[^a-zA-Z0-9]/, t("validation.passwordSymbol")),
      confirmPassword: z.string(),
    })
    .refine((d) => d.password === d.confirmPassword, {
      message: t("validation.passwordsMismatch"),
      path: ["confirmPassword"],
    });

type FormData = z.infer<ReturnType<typeof buildSchema>>;

const inputStyle: React.CSSProperties = {
  width: "100%",
  background: "var(--ff-bg-card)",
  border: "1px solid var(--ff-border-strong)",
  borderRadius: "12px",
  padding: "11px 16px",
  color: "var(--ff-text-primary)",
  fontSize: "14px",
  outline: "none",
  transition: "border-color 0.15s",
  height: "48px",
};

// Componente de requisito individual
function PasswordRequirement({ met, label }: { met: boolean; label: string }) {
  return (
    <div className="flex items-center gap-1.5">
      {met ? (
        <Check
          size={11}
          style={{ color: "var(--ff-income)", flexShrink: 0 }}
        />
      ) : (
        <X size={11} style={{ color: "var(--ff-text-muted)", flexShrink: 0 }} />
      )}
      <span
        style={{
          fontSize: "11px",
          color: met ? "var(--ff-income)" : "var(--ff-text-muted)",
          transition: "color 0.15s",
        }}
      >
        {label}
      </span>
    </div>
  );
}

export default function RegisterPage() {
  const { t } = useTranslation("auth");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const { mutate: register_, isPending } = useRegister();
  const schema = useMemo(() => buildSchema(t), [t]);

  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const passwordValue = useWatch({ control, name: "password" }) ?? "";
  const cpfValue      = useWatch({ control, name: "cpf" }) ?? "";

  const requirements = [
    { met: passwordValue.length >= 8, label: t("register.requirements.min") },
    { met: /[A-Z]/.test(passwordValue), label: t("register.requirements.upper") },
    { met: /[0-9]/.test(passwordValue), label: t("register.requirements.number") },
    { met: /[^a-zA-Z0-9]/.test(passwordValue), label: t("register.requirements.symbol") },
  ];

  const onSubmit = ({ name, cpf, gender, email, password }: FormData) =>
    register_({
      name,
      cpf,
      gender,
      email,
      password,
      currency: "BRL",
      timezone: "America/Sao_Paulo",
    });

  return (
    <div className="w-full">
      <div className="mb-8">
        <h1
          className="text-3xl font-semibold"
          style={{ color: "var(--ff-text-primary)" }}
        >
          {t("register.title")}
        </h1>
        <p className="text-sm mt-1" style={{ color: "var(--ff-text-muted)" }}>
          {t("register.subtitle")}
        </p>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <label
            htmlFor="name"
            className="block text-sm"
            style={{ color: "var(--ff-text-secondary)" }}
          >
            {t("register.name")}
          </label>
          <input
            id="name"
            placeholder={t("register.namePlaceholder")}
            {...register("name")}
            style={inputStyle}
            onFocus={(e) => (e.target.style.borderColor = "var(--ff-brand)")}
            onBlur={(e) => (e.target.style.borderColor = "var(--ff-border-strong)")}
          />
          {errors.name && (
            <p className="text-xs" style={{ color: "var(--ff-expense)" }}>
              {errors.name.message}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="cpf"
              className="block text-sm"
              style={{ color: "var(--ff-text-secondary)" }}
            >
              {t("register.cpf")}
            </label>
            <input
              id="cpf"
              placeholder="000.000.000-00"
              value={cpfValue}
              onChange={(e) =>
                setValue("cpf", maskCpf(e.target.value), {
                  shouldValidate: true,
                })
              }
              style={inputStyle}
              onFocus={(e) =>
                (e.target.style.borderColor = "var(--ff-brand)")
              }
              onBlur={(e) => (e.target.style.borderColor = "var(--ff-border-strong)")}
            />
            {errors.cpf && (
              <p className="text-xs" style={{ color: "var(--ff-expense)" }}>
                {errors.cpf.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="gender"
              className="block text-sm"
              style={{ color: "var(--ff-text-secondary)" }}
            >
              {t("register.gender")}
            </label>
            <Controller
              name="gender"
              control={control}
              render={({ field }) => (
                <Select
                  id="gender"
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  placeholder={t("register.genderPlaceholder")}
                  options={[
                    { value: "Male", label: t("register.genderMale") },
                    { value: "Female", label: t("register.genderFemale") },
                  ]}
                  style={{
                    background: "var(--ff-bg-card)",
                    borderColor: "var(--ff-border-strong)",
                    height: "48px",
                  }}
                />
              )}
            />
            {errors.gender && (
              <p className="text-xs" style={{ color: "var(--ff-expense)" }}>
                {errors.gender.message}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="email"
            className="block text-sm"
            style={{ color: "var(--ff-text-secondary)" }}
          >
            {t("register.email")}
          </label>
          <input
            id="email"
            type="email"
            placeholder={t("emailPlaceholder")}
            {...register("email")}
            style={inputStyle}
            onFocus={(e) => (e.target.style.borderColor = "var(--ff-brand)")}
            onBlur={(e) => (e.target.style.borderColor = "var(--ff-border-strong)")}
          />
          {errors.email && (
            <p className="text-xs" style={{ color: "var(--ff-expense)" }}>
              {errors.email.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="password"
            className="block text-sm"
            style={{ color: "var(--ff-text-secondary)" }}
          >
            {t("register.password")}
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="••••••••"
              {...register("password")}
              style={{ ...inputStyle, paddingRight: "44px" }}
              onFocus={(e) =>
                (e.target.style.borderColor = "var(--ff-brand)")
              }
              onBlur={(e) => (e.target.style.borderColor = "var(--ff-border-strong)")}
            />
            <button
              type="button"
              onClick={() => setShowPassword((p) => !p)}
              className="absolute right-3 top-1/2 -translate-y-1/2 transition-colors"
              style={{ color: "var(--ff-text-muted)" }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.color = "var(--ff-text-primary)")
              }
              onMouseLeave={(e) =>
                (e.currentTarget.style.color = "var(--ff-text-muted)")
              }
            >
              {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>

          {/* Requisitos de senha */}
          <div
            className="rounded-xl p-3 mt-1"
            style={{
              background: "var(--ff-bg-elevated)",
              border: "1px solid var(--ff-border-strong)",
            }}
          >
            <p
              style={{
                fontSize: "11px",
                color: "var(--ff-text-muted)",
                marginBottom: "6px",
                fontWeight: 500,
              }}
            >
              {t("register.passwordRequirements")}
            </p>
            <div className="grid grid-cols-2 gap-1">
              {requirements.map((r) => (
                <PasswordRequirement
                  key={r.label}
                  met={r.met}
                  label={r.label}
                />
              ))}
            </div>
          </div>

          {errors.password && (
            <p className="text-xs" style={{ color: "var(--ff-expense)" }}>
              {errors.password.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="confirmPassword"
            className="block text-sm"
            style={{ color: "var(--ff-text-secondary)" }}
          >
            {t("register.confirmPassword")}
          </label>
          <div className="relative">
            <input
              id="confirmPassword"
              type={showConfirm ? "text" : "password"}
              placeholder="••••••••"
              {...register("confirmPassword")}
              style={{ ...inputStyle, paddingRight: "44px" }}
              onFocus={(e) =>
                (e.target.style.borderColor = "var(--ff-brand)")
              }
              onBlur={(e) => (e.target.style.borderColor = "var(--ff-border-strong)")}
            />
            <button
              type="button"
              onClick={() => setShowConfirm((p) => !p)}
              className="absolute right-3 top-1/2 -translate-y-1/2 transition-colors"
              style={{ color: "var(--ff-text-muted)" }}
              onMouseEnter={(e) =>
                (e.currentTarget.style.color = "var(--ff-text-primary)")
              }
              onMouseLeave={(e) =>
                (e.currentTarget.style.color = "var(--ff-text-muted)")
              }
            >
              {showConfirm ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
          {errors.confirmPassword && (
            <p className="text-xs" style={{ color: "var(--ff-expense)" }}>
              {errors.confirmPassword.message}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="w-full h-12 rounded-xl font-medium transition-colors disabled:opacity-50 flex items-center justify-center gap-2 mt-2"
          style={{
            background: "var(--ff-brand)",
            color: "var(--ff-on-brand)",
          }}
          onMouseEnter={(e) => {
            if (!isPending)
              e.currentTarget.style.background = "var(--ff-brand-hover)";
          }}
          onMouseLeave={(e) => {
            if (!isPending)
              e.currentTarget.style.background = "var(--ff-brand)";
          }}
        >
          {isPending ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              {t("common:actions.loading")}
            </>
          ) : (
            t("register.submit")
          )}
        </button>
      </form>

      <p
        className="text-center text-sm mt-6"
        style={{ color: "var(--ff-text-muted)" }}
      >
        {t("register.hasAccount")}{" "}
        <Link
          to="/login"
          className="font-medium transition-colors"
          style={{ color: "var(--ff-brand-ink)" }}
        >
          {t("register.login")}
        </Link>
      </p>
    </div>
  );
}
