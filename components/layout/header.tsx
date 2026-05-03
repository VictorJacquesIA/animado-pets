"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const navLinks = [
  { label: "Como funciona", href: "/#como-funciona" },
  { label: "Planos", href: "/#planos" },
  { label: "Depoimentos", href: "/#depoimentos" },
  { label: "FAQ", href: "/#faq" },
];

export function Header({ logoUrl }: { logoUrl?: string | null }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-pink-light/60 bg-cream/90 backdrop-blur-md">
      <div className="container flex h-16 items-center justify-between">
        {/* Logo */}
        <Link
          href="/"
          className="flex items-center gap-2 font-heading text-2xl font-bold text-pink"
          aria-label="Animado Pets — página inicial"
        >
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="Animado Pets" className="h-8 w-auto" />
          ) : (
            <>
              <span
                className="flex h-8 w-8 items-center justify-center rounded-full bg-pink text-white text-sm"
                aria-hidden="true"
              >
                🐾
              </span>
              Animado Pets
            </>
          )}
        </Link>

        {/* Nav — desktop */}
        <nav className="hidden md:flex items-center gap-6" aria-label="Navegação principal">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-dark-mid transition-colors hover:text-pink"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* CTA — desktop */}
        <div className="hidden md:flex items-center gap-3">
          <Button variant="ghost" size="sm" asChild>
            <Link href="/login">Sou assinante</Link>
          </Button>
          <Button size="sm" asChild>
            <Link href="/assinar">Assinar agora</Link>
          </Button>
        </div>

        {/* Hamburger — mobile */}
        <button
          className="md:hidden rounded-md p-2 text-dark-mid hover:bg-pink-light transition-colors"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? "Fechar menu" : "Abrir menu"}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile menu */}
      <div
        className={cn(
          "md:hidden overflow-hidden transition-all duration-300 border-t border-pink-light/60",
          mobileOpen ? "max-h-96 opacity-100" : "max-h-0 opacity-0"
        )}
        aria-hidden={!mobileOpen}
      >
        <nav
          className="container flex flex-col gap-1 py-4"
          aria-label="Navegação mobile"
        >
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="rounded-lg px-3 py-2 text-sm font-medium text-dark-mid hover:bg-pink-light hover:text-dark transition-colors"
              onClick={() => setMobileOpen(false)}
            >
              {link.label}
            </Link>
          ))}
          <div className="mt-3 flex flex-col gap-2 border-t border-pink-light/60 pt-3">
            <Button variant="outline" size="sm" asChild>
              <Link href="/login" onClick={() => setMobileOpen(false)}>
                Entrar
              </Link>
            </Button>
            <Button size="sm" asChild>
              <Link href="/assinar" onClick={() => setMobileOpen(false)}>
                Assinar agora
              </Link>
            </Button>
          </div>
        </nav>
      </div>
    </header>
  );
}
