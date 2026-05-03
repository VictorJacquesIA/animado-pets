"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, AlertCircle } from "lucide-react";
import { z } from "zod";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { loginAction, registerAction } from "@/app/actions/auth";

// ---------------------------------------------------------------------------
// Schemas Zod
// ---------------------------------------------------------------------------

const loginSchema = z.object({
  email: z.string().email("E-mail inválido"),
  senha: z.string().min(1, "Informe a senha"),
});

const cadastroSchema = z.object({
  nome: z.string().min(2, "Nome precisa ter ao menos 2 caracteres"),
  email: z.string().email("E-mail inválido"),
  senha: z
    .string()
    .min(8, "Mínimo de 8 caracteres")
    .refine((v) => /[A-Z]/.test(v), "Precisa ter pelo menos 1 letra maiúscula")
    .refine((v) => /[0-9]/.test(v), "Precisa ter pelo menos 1 número")
    .refine(
      (v) => /[!@#$%^&*()\-_=+\[\]{};':"\\|,.<>/?`~]/.test(v),
      "Precisa ter pelo menos 1 caractere especial"
    ),
});

type LoginFormData = z.infer<typeof loginSchema>;
type CadastroFormData = z.infer<typeof cadastroSchema>;

// ---------------------------------------------------------------------------
// Password strength meter
// ---------------------------------------------------------------------------

function calcStrength(senha: string): 0 | 1 | 2 | 3 {
  if (!senha) return 0;
  let met = 0;
  if (senha.length >= 8) met++;
  if (/[A-Z]/.test(senha)) met++;
  if (/[0-9]/.test(senha)) met++;
  if (/[!@#$%^&*()\-_=+\[\]{};':"\\|,.<>/?`~]/.test(senha)) met++;
  if (met <= 1) return 1;
  if (met <= 3) return 2;
  return 3;
}

function PasswordStrength({ senha }: { senha: string }) {
  const strength = calcStrength(senha);
  if (!senha) return null;

  const labels = ["", "Fraca", "Média", "Forte"];
  const colors = ["", "bg-red-400", "bg-yellow", "bg-green"];
  const textColors = ["", "text-red-500", "text-yellow-600", "text-green"];

  return (
    <div className="mt-2 space-y-1" aria-live="polite">
      <div className="flex gap-1">
        {[1, 2, 3].map((bar) => (
          <div
            key={bar}
            className={cn(
              "h-1 flex-1 rounded-full transition-all duration-300",
              bar <= strength ? colors[strength] : "bg-dark-mid/15"
            )}
          />
        ))}
      </div>
      <p className={cn("text-xs font-medium", textColors[strength])}>
        Senha {labels[strength]}
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Google SVG inline (lucide-react v1.x removeu o ícone)
// ---------------------------------------------------------------------------

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M47.5 24.55c0-1.64-.15-3.22-.42-4.73H24.5v8.95h12.94c-.56 3-2.27 5.55-4.84 7.26v6.03h7.84c4.59-4.23 7.06-10.46 7.06-17.51z"
      />
      <path
        fill="#34A853"
        d="M24.5 48c6.48 0 11.93-2.15 15.9-5.84l-7.84-6.03c-2.17 1.45-4.94 2.31-8.06 2.31-6.2 0-11.45-4.18-13.32-9.8H3.07v6.23C7.02 42.6 15.15 48 24.5 48z"
      />
      <path
        fill="#FBBC05"
        d="M11.18 28.64A14.38 14.38 0 0 1 10.5 24c0-1.62.28-3.19.68-4.64V13.13H3.07A23.95 23.95 0 0 0 .5 24c0 3.87.93 7.53 2.57 10.87l8.11-6.23z"
      />
      <path
        fill="#EA4335"
        d="M24.5 9.56c3.5 0 6.62 1.2 9.09 3.56l6.8-6.8C36.43 2.39 30.98 0 24.5 0 15.15 0 7.02 5.4 3.07 13.13l8.11 6.24C12.05 13.74 18.3 9.56 24.5 9.56z"
      />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Input helper
// ---------------------------------------------------------------------------

function InputField({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-dark">
        {label}
      </label>
      {children}
      {error && (
        <p className="flex items-center gap-1 text-xs text-red-500" role="alert">
          <AlertCircle className="h-3 w-3 flex-shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}

const inputCls =
  "h-11 w-full rounded-xl border border-dark-mid/25 bg-white px-4 text-sm text-dark placeholder:text-dark-mid/50 " +
  "focus:outline-none focus:ring-2 focus:ring-pink focus:border-transparent " +
  "disabled:opacity-50 disabled:cursor-not-allowed transition-colors";

// ---------------------------------------------------------------------------
// Login Form
// ---------------------------------------------------------------------------

function LoginForm({ redirectTo }: { redirectTo: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormData>({ resolver: zodResolver(loginSchema) });

  function onSubmit(data: LoginFormData) {
    setServerError(null);
    startTransition(async () => {
      const result = await loginAction(data.email, data.senha);
      if (!result.success) {
        setServerError(result.error);
      } else {
        router.push(redirectTo);
        router.refresh();
      }
    });
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <InputField id="login-email" label="E-mail" error={errors.email?.message}>
        <input
          id="login-email"
          type="email"
          autoComplete="email"
          placeholder="seu@email.com.br"
          disabled={isPending}
          className={cn(inputCls, errors.email && "border-red-400 focus:ring-red-400")}
          {...register("email")}
        />
      </InputField>

      <InputField id="login-senha" label="Senha" error={errors.senha?.message}>
        <div className="relative">
          <input
            id="login-senha"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="••••••••"
            disabled={isPending}
            className={cn(
              inputCls,
              "pr-11",
              errors.senha && "border-red-400 focus:ring-red-400"
            )}
            {...register("senha")}
          />
          <button
            type="button"
            onClick={() => setShowPassword((p) => !p)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-mid hover:text-dark transition-colors"
            aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </InputField>

      <div className="text-right -mt-1">
        <Link
          href="/recuperar-senha"
          className="text-xs text-pink hover:underline font-medium"
        >
          Esqueci minha senha
        </Link>
      </div>

      {serverError && (
        <div
          role="alert"
          aria-live="assertive"
          className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
          {serverError}
        </div>
      )}

      <Button
        type="submit"
        size="lg"
        disabled={isPending}
        className="w-full mt-2"
      >
        {isPending ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Cadastro Form
// ---------------------------------------------------------------------------

function CadastroForm({ redirectTo }: { redirectTo: string }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [serverSuccess, setServerSuccess] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<CadastroFormData>({ resolver: zodResolver(cadastroSchema) });

  const senhaValue = watch("senha") ?? "";

  function onSubmit(data: CadastroFormData) {
    setServerError(null);
    startTransition(async () => {
      const result = await registerAction(data.nome, data.email, data.senha);
      if (!result.success) {
        setServerError(result.error);
      } else {
        setServerSuccess(true);
        // Auto-login after register
        setTimeout(() => {
          router.push(redirectTo);
          router.refresh();
        }, 1500);
      }
    });
  }

  if (serverSuccess) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="py-8 text-center space-y-3"
      >
        <div className="text-5xl" aria-hidden="true">🐾</div>
        <p className="font-heading text-lg font-semibold text-dark">
          Conta criada com sucesso!
        </p>
        <p className="text-sm text-dark-mid">
          Redirecionando…
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <InputField id="reg-nome" label="Seu nome" error={errors.nome?.message}>
        <input
          id="reg-nome"
          type="text"
          autoComplete="given-name"
          placeholder="Como você se chama?"
          disabled={isPending}
          className={cn(inputCls, errors.nome && "border-red-400 focus:ring-red-400")}
          {...register("nome")}
        />
      </InputField>

      <InputField id="reg-email" label="E-mail" error={errors.email?.message}>
        <input
          id="reg-email"
          type="email"
          autoComplete="email"
          placeholder="seu@email.com.br"
          disabled={isPending}
          className={cn(inputCls, errors.email && "border-red-400 focus:ring-red-400")}
          {...register("email")}
        />
      </InputField>

      <InputField id="reg-senha" label="Senha" error={errors.senha?.message}>
        <div className="relative">
          <input
            id="reg-senha"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Crie uma senha forte"
            disabled={isPending}
            className={cn(
              inputCls,
              "pr-11",
              errors.senha && "border-red-400 focus:ring-red-400"
            )}
            {...register("senha")}
          />
          <button
            type="button"
            onClick={() => setShowPassword((p) => !p)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-dark-mid hover:text-dark transition-colors"
            aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
        <PasswordStrength senha={senhaValue} />
      </InputField>

      {serverError && (
        <div
          role="alert"
          aria-live="assertive"
          className="flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
          {serverError}
        </div>
      )}

      <Button
        type="submit"
        size="lg"
        disabled={isPending}
        className="w-full mt-2"
      >
        {isPending ? "Criando conta…" : "Criar conta grátis"}
      </Button>

      <p className="text-center text-xs text-dark-mid/70">
        Ao criar sua conta você concorda com os{" "}
        <Link href="/termos" className="underline hover:text-dark">
          Termos de Uso
        </Link>{" "}
        e{" "}
        <Link href="/privacidade" className="underline hover:text-dark">
          Política de Privacidade
        </Link>
        .
      </p>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Page principal
// ---------------------------------------------------------------------------

export default function LoginPage() {
  const searchParams = useSearchParams();
  const redirectTo = searchParams.get("redirect") ?? "/dashboard";
  const defaultTab = (searchParams.get("tab") as "entrar" | "cadastro") ?? "entrar";

  const [tab, setTab] = useState<"entrar" | "cadastro">(defaultTab);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [oauthError, setOauthError] = useState<string | null>(null);

  async function handleGoogleLogin() {
    setOauthError(null);
    setOauthLoading(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectTo)}`,
      },
    });
    if (error) {
      setOauthError("Erro ao conectar com o Google. Tente novamente.");
      setOauthLoading(false);
    }
    // Sem else: o browser será redirecionado automaticamente pelo Supabase
  }

  return (
    <div className="min-h-screen bg-cream flex items-center justify-center p-4">
      <div className="w-full max-w-[440px]">

        {/* Logo / marca */}
        <div className="text-center mb-8">
          <Link href="/" aria-label="Voltar para a página inicial">
            <span className="font-heading text-[1.8rem] font-semibold text-dark leading-none">
              Animado{" "}
              <span className="text-pink">Pets</span>
            </span>
          </Link>
          <p className="mt-1 text-sm text-dark-mid">
            {tab === "entrar"
              ? "Bem-vindo de volta! 🐾"
              : "Crie sua conta e comece hoje 🐾"}
          </p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-3xl shadow-[0_16px_48px_rgba(255,29,142,.18)] p-8">

          {/* Tabs */}
          <div
            className="flex bg-cream rounded-xl p-1 mb-7"
            role="tablist"
            aria-label="Modo de acesso"
          >
            {(["entrar", "cadastro"] as const).map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                aria-controls={`panel-${t}`}
                id={`tab-${t}`}
                onClick={() => setTab(t)}
                className={cn(
                  "flex-1 rounded-lg py-2.5 text-sm font-medium font-body transition-all duration-200",
                  tab === t
                    ? "bg-white shadow-sm text-dark"
                    : "text-dark-mid hover:text-dark"
                )}
              >
                {t === "entrar" ? "Entrar" : "Criar conta"}
              </button>
            ))}
          </div>

          {/* Google OAuth */}
          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={oauthLoading}
            className="w-full h-11 flex items-center justify-center gap-3 rounded-xl border border-dark-mid/20 text-sm font-medium font-body text-dark hover:bg-cream disabled:opacity-50 disabled:cursor-not-allowed transition-colors mb-6"
            aria-label="Continuar com Google"
          >
            <GoogleIcon />
            {oauthLoading ? "Redirecionando…" : "Continuar com Google"}
          </button>

          {oauthError && (
            <p
              role="alert"
              aria-live="assertive"
              className="mb-4 text-xs text-red-600 text-center"
            >
              {oauthError}
            </p>
          )}

          {/* Divisor */}
          <div className="relative mb-6">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-dark-mid/15" />
            </div>
            <div className="relative flex justify-center">
              <span className="bg-white px-3 text-xs text-dark-mid/60">
                ou use e-mail
              </span>
            </div>
          </div>

          {/* Painel de formulário */}
          <div
            id={`panel-${tab}`}
            role="tabpanel"
            aria-labelledby={`tab-${tab}`}
          >
            {tab === "entrar" ? (
              <LoginForm redirectTo={redirectTo} />
            ) : (
              <CadastroForm redirectTo={redirectTo} />
            )}
          </div>
        </div>

        {/* Link de troca de tab */}
        <p className="mt-6 text-center text-sm text-dark-mid">
          {tab === "entrar" ? (
            <>
              Não tem conta?{" "}
              <button
                onClick={() => setTab("cadastro")}
                className="text-pink font-medium hover:underline"
              >
                Criar conta grátis
              </button>
            </>
          ) : (
            <>
              Já tem conta?{" "}
              <button
                onClick={() => setTab("entrar")}
                className="text-pink font-medium hover:underline"
              >
                Entrar
              </button>
            </>
          )}
        </p>
      </div>
    </div>
  );
}
