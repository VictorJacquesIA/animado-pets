import Link from "next/link";
import { Mail, Phone } from "lucide-react";

type ConteudoMap = Map<string, { valor_texto: string | null; valor_imagem_url: string | null }>;

interface SocialLink {
  label: string;
  href: string;
  type?: string;
}

interface NavLink {
  label: string;
  href: string;
}

const FALLBACK_PRODUTO: NavLink[] = [
  { label: "Como funciona", href: "/#como-funciona" },
  { label: "Planos e preços", href: "/#planos" },
  { label: "Depoimentos", href: "/#depoimentos" },
  { label: "FAQ", href: "/#faq" },
];

const FALLBACK_CONTA: NavLink[] = [
  { label: "Sou assinante", href: "/login" },
  { label: "Criar conta", href: "/cadastro" },
  { label: "Minha assinatura", href: "/dashboard" },
];

const FALLBACK_LEGAL: NavLink[] = [
  { label: "Termos de uso", href: "/termos" },
  { label: "Política de privacidade", href: "/privacidade" },
  { label: "Política de entrega", href: "/entrega" },
];

const FALLBACK_SOCIAIS: SocialLink[] = [
  { label: "Instagram da Animado Pets", href: "https://instagram.com/animadopets", type: "instagram" },
  { label: "E-mail da Animado Pets", href: "mailto:contato@animadopets.com.br", type: "email" },
  { label: "WhatsApp da Animado Pets", href: "https://wa.me/5511999999999", type: "whatsapp" },
];

function parseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function SocialIcon({ type }: { type?: string }) {
  if (type === "instagram") {
    return (
      <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" />
      </svg>
    );
  }
  if (type === "email") return <Mail className="h-4 w-4" />;
  if (type === "whatsapp") return <Phone className="h-4 w-4" />;
  return <Mail className="h-4 w-4" />;
}

export function Footer({
  logoUrl,
  conteudoMap,
}: {
  logoUrl?: string | null;
  conteudoMap: ConteudoMap;
}) {
  const currentYear = new Date().getFullYear();

  const descricao =
    conteudoMap.get("footer_descricao")?.valor_texto ??
    "Assinatura mensal de produtos premium para o seu melhor amigo. Feito com amor, entregue na sua porta.";

  const sociais = parseJson<SocialLink[]>(
    conteudoMap.get("footer_redes_sociais")?.valor_texto,
    FALLBACK_SOCIAIS
  );

  const linksProduto = parseJson<NavLink[]>(
    conteudoMap.get("footer_links_produto")?.valor_texto,
    FALLBACK_PRODUTO
  );

  const linksConta = parseJson<NavLink[]>(
    conteudoMap.get("footer_links_conta")?.valor_texto,
    FALLBACK_CONTA
  );

  const linksLegal = parseJson<NavLink[]>(
    conteudoMap.get("footer_links_legal")?.valor_texto,
    FALLBACK_LEGAL
  );

  return (
    <footer className="border-t border-pink-light/60 bg-dark text-cream">
      <div className="container py-12">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {/* Brand */}
          <div className="flex flex-col gap-4">
            <Link
              href="/"
              className="flex items-center gap-2 font-heading text-xl font-bold text-pink"
              aria-label="Animado Pets"
            >
              {logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={logoUrl} alt="Animado Pets" className="h-7 w-auto" />
              ) : (
                <>
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-pink text-white text-xs" aria-hidden="true">
                    🐾
                  </span>
                  Animado Pets
                </>
              )}
            </Link>
            <p className="text-sm text-cream/70 leading-relaxed max-w-xs">
              {descricao}
            </p>
            {/* Social links */}
            <div className="flex items-center gap-3">
              {sociais.map((s) => (
                <a
                  key={s.href}
                  href={s.href}
                  target={s.href.startsWith("mailto:") ? undefined : "_blank"}
                  rel={s.href.startsWith("mailto:") ? undefined : "noopener noreferrer"}
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-dark-mid/50 text-cream/70 hover:bg-pink hover:text-white transition-colors"
                  aria-label={s.label}
                >
                  <SocialIcon type={s.type} />
                </a>
              ))}
            </div>
          </div>

          {/* Produto */}
          <div>
            <h3 className="mb-4 font-heading text-sm font-semibold uppercase tracking-wider text-cream/50">
              Produto
            </h3>
            <ul className="flex flex-col gap-2">
              {linksProduto.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-cream/70 hover:text-pink transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Conta */}
          <div>
            <h3 className="mb-4 font-heading text-sm font-semibold uppercase tracking-wider text-cream/50">
              Minha conta
            </h3>
            <ul className="flex flex-col gap-2">
              {linksConta.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-cream/70 hover:text-pink transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h3 className="mb-4 font-heading text-sm font-semibold uppercase tracking-wider text-cream/50">
              Legal
            </h3>
            <ul className="flex flex-col gap-2">
              {linksLegal.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-cream/70 hover:text-pink transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-10 border-t border-dark-mid/50 pt-6 flex items-center justify-center text-xs text-cream/40">
          <p>&copy; {currentYear} Animado Pets. Todos os direitos reservados.</p>
        </div>
      </div>
    </footer>
  );
}
