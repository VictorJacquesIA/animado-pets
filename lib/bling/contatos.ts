/**
 * lib/bling/contatos.ts
 *
 * Gerencia contatos no Bling ERP.
 *
 * Estratégia: busca por CPF. Se não encontrar, cria novo contato.
 * Retorna o ID do contato no Bling (string numérica).
 */

import { blingFetch } from "./client";
import type { ProfileRow, EnderecoRow } from "@/types/database";

// ---------------------------------------------------------------------------
// Tipos da API Bling v3
// ---------------------------------------------------------------------------

type BlingContatoResumo = {
  id: number;
  nome: string;
  numeroDocumento: string;
};

type BlingContatoListResponse = {
  data: BlingContatoResumo[];
};

type BlingContatoCriadoResponse = {
  data: { id: number };
};

// ---------------------------------------------------------------------------
// API pública
// ---------------------------------------------------------------------------

/**
 * Busca um contato no Bling pelo CPF do profile. Se não existir, cria.
 *
 * @returns ID do contato no Bling como string
 */
export async function criarOuBuscarContato(
  profile: ProfileRow,
  endereco: EnderecoRow
): Promise<string> {
  const cpfLimpo = profile.cpf?.replace(/\D/g, "") ?? "";

  // Tenta buscar por CPF primeiro (evita duplicatas)
  if (cpfLimpo) {
    const lista = await blingFetch<BlingContatoListResponse>(
      `/contatos?numeroDocumento=${encodeURIComponent(cpfLimpo)}&page=1&limit=1`
    );
    if (lista.data?.length > 0) {
      return String(lista.data[0].id);
    }
  }

  // Cria contato novo
  const payload: Record<string, unknown> = {
    nome: profile.nome,
    tipoPessoa: "F", // Pessoa Física
    situacao: "A",   // Ativo
    endereco: {
      endereco: endereco.rua,
      numero: endereco.numero,
      bairro: endereco.bairro,
      cep: endereco.cep.replace(/\D/g, ""),
      municipio: endereco.cidade,
      uf: endereco.estado,
      pais: "Brasil",
      ...(endereco.complemento ? { complemento: endereco.complemento } : {}),
    },
  };

  if (cpfLimpo) payload.numeroDocumento = cpfLimpo;
  if (profile.telefone) {
    payload.telefones = [
      {
        numero: profile.telefone.replace(/\D/g, ""),
        tipo: "C", // Celular
      },
    ];
  }

  const criado = await blingFetch<BlingContatoCriadoResponse>("/contatos", {
    method: "POST",
    body: JSON.stringify(payload),
  });

  return String(criado.data.id);
}
