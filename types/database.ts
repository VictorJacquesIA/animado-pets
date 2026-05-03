// =============================================================================
// ANIMADO PETS — Tipos TypeScript do banco de dados Supabase
//
// Espelha as migrations 001, 002, 003, 004 e 005.
// Para regenerar automaticamente após mudanças no schema:
//   npx supabase gen types typescript --project-id <SEU_PROJECT_ID> > types/database.ts
// Ou localmente:
//   npx supabase gen types typescript --local > types/database.ts
// =============================================================================

// ---------------------------------------------------------------------------
// ENUMS
// ---------------------------------------------------------------------------

export type PorteEnum = "micro" | "pequeno" | "medio" | "grande";
export type GeneroEnum = "macho" | "femea";
export type TipoPlanoEnum = "box" | "tapete";
export type StatusAssinaturaEnum =
  | "ativo"
  | "cancelado"
  | "inadimplente"
  | "pausado"
  | "trial";
export type PeriodicidadeEnum = "mensal" | "semestral" | "anual";
export type StatusPagamentoEnum =
  | "pendente"
  | "aprovado"
  | "recusado"
  | "reembolsado"
  | "cancelado";
export type MetodoPagamentoEnum = "cartao_credito" | "pix" | "boleto";

/** Adicionado na migration 003, ampliado na 005 */
export type StatusEntregaEnum =
  | "aguardando_pagamento"
  | "pagamento_confirmado"
  | "separando"
  | "enviado"
  | "entregue"
  | "devolvido"
  /** migration 005: entrega com falha na integração Bling — requer reprocessamento */
  | "erro_bling";

// ---------------------------------------------------------------------------
// TABELAS — Row types (leitura do banco)
// ---------------------------------------------------------------------------

export type ProfileRow = {
  id: string;
  user_id: string;
  nome: string;
  cpf: string | null;
  telefone: string | null;
  conta_status: "pendente" | "ativa";
  senha_criada_em: string | null;
  created_at: string;
};

export type PetRow = {
  id: string;
  owner_id: string;
  nome: string;
  raca: string | null;
  porte: PorteEnum;
  peso: number | null;
  data_nascimento: string | null;
  genero: GeneroEnum;
  created_at: string;
};

export type PlanoRow = {
  id: string;
  slug: string;
  nome: string;
  descricao: string | null;
  tipo: TipoPlanoEnum;
  preco_mensal: number | null;
  preco_semestral: number | null;
  preco_anual: number | null;
  features: string[];
  imagem_url: string | null;
  ativo: boolean;
  ordem: number;
  created_at: string;
  // --- migration 004 ---
  /** 0 = mensal sem fidelidade, 6 = semestral, 12 = anual */
  meses_fidelidade: number;
  /** ID do plano de assinatura criado no Mercado Pago via API */
  mp_preapproval_plan_id: string | null;
  // --- migration 005 ---
  /** ID numérico do produto correspondente no Bling ERP */
  bling_produto_id: string | null;
  // --- migration 007 ---
  /** Mensagem pré-definida para upgrade via WhatsApp (opcional) */
  whatsapp_msg_upgrade: string | null;
};

/** Atualizado na migration 003: +endereco_id, +creditos_envio, +creditos_usados, +valor_por_envio */
export type AssinaturaRow = {
  id: string;
  user_id: string;
  plano_id: string;
  status: StatusAssinaturaEnum;
  data_inicio: string;
  data_renovacao: string | null;
  periodicidade: PeriodicidadeEnum;
  payment_id: string | null;
  upsell_tapete: boolean;
  // --- migration 003 ---
  endereco_id: string | null;
  /** Total de envios contratados: mensal=1 (renova), semestral=6, anual=12 */
  creditos_envio: number;
  /** Quantos envios já foram liberados para o Bling */
  creditos_usados: number;
  /** Valor da NF-e por envio: preco_pago / num_meses */
  valor_por_envio: number | null;
  created_at: string;
  // --- migration 004 ---
  /** ID da assinatura (preapproval) criada no Mercado Pago */
  mp_subscription_id: string | null;
  /** Data até quando o cliente tem fidelidade. NULL = mensal sem fidelidade */
  data_fim_fidelidade: string | null;
  /** Flag: e-mail de aviso de renovação já foi enviado (30 dias antes) */
  aviso_renovacao_enviado: boolean;
  /** Multa calculada no momento do cancelamento antecipado */
  multa_cancelamento: number | null;
  /** Valor do frete por ciclo cobrado na assinatura. 0 = frete grátis */
  valor_frete: number;
  /** Pet vinculado a esta assinatura. NULL para assinaturas anteriores à migration 009. */
  pet_id: string | null;
};

export type PagamentoRow = {
  id: string;
  assinatura_id: string;
  valor: number;
  status: StatusPagamentoEnum;
  metodo: MetodoPagamentoEnum | null;
  payload_mp: Record<string, unknown> | null;
  created_at: string;
};

export type EnderecoRow = {
  id: string;
  user_id: string;
  cep: string;
  rua: string;
  numero: string;
  complemento: string | null;
  bairro: string;
  cidade: string;
  estado: string;
  created_at: string;
};

export type ConteudoSiteRow = {
  id: string;
  chave: string;
  valor_texto: string | null;
  valor_imagem_url: string | null;
  secao: string;
  updated_at: string;
  updated_by: string | null;
};

export type AuditLogRow = {
  id: string;
  user_id: string | null;
  acao: string;
  tabela: string;
  ip: string | null;
  created_at: string;
};

/** Adicionada na migration 003 */
export type EntregaRow = {
  id: string;
  assinatura_id: string;
  user_id: string;
  /** Data do mês de competência, sempre dia 1. Ex: "2025-08-01" = box de agosto */
  ciclo: string;
  status: StatusEntregaEnum;
  codigo_rastreio: string | null;
  transportadora: string | null;
  url_rastreio: string | null;
  data_envio: string | null;
  data_entrega_prev: string | null;
  data_entregue: string | null;
  bling_pedido_id: string | null;
  bling_nfe_id: string | null;
  bling_nfe_numero: string | null;
  bling_nfe_url: string | null;
  peso_kg: number | null;
  created_at: string;
  updated_at: string;
};

/** Adicionada na migration 005 — singleton OAuth2 token do Bling ERP */
export type BlingTokenRow = {
  id: string;
  access_token: string;
  refresh_token: string;
  expires_at: string;
  updated_at: string;
};

/** Adicionada na migration 007 — configurações de integrações externas */
export type ConfigIntegracaoRow = {
  id: string;
  chave: string;
  valor: string | null;
  descricao: string | null;
  updated_at: string;
  updated_by: string | null;
};

/** Adicionada na migration 006 — chaves de API para integrações externas */
export type ApiKeyRow = {
  id: string;
  name: string;
  key_prefix: string;
  key_hash: string;
  scopes: string[];
  active: boolean;
  last_used_at: string | null;
  created_by: string | null;
  created_at: string;
};

/** Adicionada na migration 003 */
export type LeadTapeteRow = {
  id: string;
  nome: string;
  email: string;
  created_at: string;
};

// ---------------------------------------------------------------------------
// INSERT types (campos opcionais com default no banco)
// ---------------------------------------------------------------------------

export type ConfigIntegracaoInsert = Omit<ConfigIntegracaoRow, "id" | "updated_at"> & {
  id?: string;
  updated_at?: string;
};

export type ConfigIntegracaoUpdate = Partial<Omit<ConfigIntegracaoRow, "id" | "chave">>;

export type ProfileInsert = Omit<ProfileRow, "id" | "created_at" | "conta_status" | "senha_criada_em"> & {
  id?: string;
  created_at?: string;
  conta_status?: "pendente" | "ativa";
  senha_criada_em?: string | null;
};

export type PetInsert = Omit<PetRow, "id" | "created_at" | "raca" | "peso" | "data_nascimento"> & {
  id?: string;
  created_at?: string;
  raca?: string | null;
  peso?: number | null;
  data_nascimento?: string | null;
};

export type PlanoInsert = Omit<PlanoRow, "id" | "created_at"> & {
  id?: string;
  created_at?: string;
  features?: string[];
  ativo?: boolean;
  ordem?: number;
  meses_fidelidade?: number;
  mp_preapproval_plan_id?: string | null;
  bling_produto_id?: string | null;
};

export type AssinaturaInsert = Omit<
  AssinaturaRow,
  | "id"
  | "created_at"
  | "status"
  | "data_inicio"
  | "creditos_envio"
  | "creditos_usados"
  | "aviso_renovacao_enviado"
  | "data_renovacao"
  | "payment_id"
  | "mp_subscription_id"
  | "data_fim_fidelidade"
  | "multa_cancelamento"
  | "valor_frete"
  | "pet_id"
> & {
  id?: string;
  created_at?: string;
  status?: StatusAssinaturaEnum;
  data_inicio?: string;
  creditos_envio?: number;
  creditos_usados?: number;
  aviso_renovacao_enviado?: boolean;
  data_renovacao?: string | null;
  payment_id?: string | null;
  mp_subscription_id?: string | null;
  data_fim_fidelidade?: string | null;
  multa_cancelamento?: number | null;
  valor_frete?: number;
  pet_id?: string | null;
};

export type PagamentoInsert = Omit<
  PagamentoRow,
  "id" | "created_at" | "status"
> & {
  id?: string;
  created_at?: string;
  status?: StatusPagamentoEnum;
};

export type EnderecoInsert = Omit<EnderecoRow, "id" | "created_at"> & {
  id?: string;
  created_at?: string;
};

export type ConteudoSiteInsert = Omit<ConteudoSiteRow, "id" | "updated_at" | "valor_texto" | "valor_imagem_url"> & {
  id?: string;
  updated_at?: string;
  valor_texto?: string | null;
  valor_imagem_url?: string | null;
};

export type AuditLogInsert = Omit<AuditLogRow, "id" | "created_at" | "ip"> & {
  id?: string;
  created_at?: string;
  ip?: string | null;
};

export type ApiKeyInsert = Omit<ApiKeyRow, "id" | "created_at"> & {
  id?: string;
  created_at?: string;
  last_used_at?: string | null;
};

export type EntregaInsert = Omit<
  EntregaRow,
  | "id" | "created_at" | "updated_at" | "status"
  | "codigo_rastreio" | "transportadora" | "url_rastreio" | "data_envio"
  | "data_entrega_prev" | "data_entregue" | "bling_pedido_id" | "bling_nfe_id"
  | "bling_nfe_numero" | "bling_nfe_url" | "peso_kg"
> & {
  id?: string;
  created_at?: string;
  updated_at?: string;
  status?: StatusEntregaEnum;
  codigo_rastreio?: string | null;
  transportadora?: string | null;
  url_rastreio?: string | null;
  data_envio?: string | null;
  data_entrega_prev?: string | null;
  data_entregue?: string | null;
  bling_pedido_id?: string | null;
  bling_nfe_id?: string | null;
  bling_nfe_numero?: string | null;
  bling_nfe_url?: string | null;
  peso_kg?: number | null;
};

export type LeadTapeteInsert = Omit<LeadTapeteRow, "id" | "created_at"> & {
  id?: string;
  created_at?: string;
};

// ---------------------------------------------------------------------------
// UPDATE types (todos os campos opcionais, exceto chaves primárias)
// ---------------------------------------------------------------------------

export type ProfileUpdate = Partial<
  Omit<ProfileRow, "id" | "user_id" | "created_at">
>;

export type PetUpdate = Partial<
  Omit<PetRow, "id" | "owner_id" | "created_at">
>;

export type PlanoUpdate = Partial<Omit<PlanoRow, "id" | "created_at">>;

export type AssinaturaUpdate = Partial<
  Omit<AssinaturaRow, "id" | "user_id" | "created_at">
>;

export type PagamentoUpdate = Partial<
  Omit<PagamentoRow, "id" | "assinatura_id" | "created_at">
>;

export type EnderecoUpdate = Partial<
  Omit<EnderecoRow, "id" | "user_id" | "created_at">
>;

export type ConteudoSiteUpdate = Partial<Omit<ConteudoSiteRow, "id">>;

export type EntregaUpdate = Partial<
  Omit<EntregaRow, "id" | "assinatura_id" | "user_id" | "ciclo" | "created_at">
>;

// leads_tapete é imutável após inserção
export type LeadTapeteUpdate = never;

// ---------------------------------------------------------------------------
// TIPO PRINCIPAL: Database (compatível com o Supabase SDK)
// Usado como genérico: createClient<Database>()
// ---------------------------------------------------------------------------

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: ProfileInsert;
        Update: ProfileUpdate;
        Relationships: [
          {
            foreignKeyName: "profiles_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: true;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      pets: {
        Row: PetRow;
        Insert: PetInsert;
        Update: PetUpdate;
        Relationships: [
          {
            foreignKeyName: "pets_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      planos: {
        Row: PlanoRow;
        Insert: PlanoInsert;
        Update: PlanoUpdate;
        Relationships: [];
      };
      assinaturas: {
        Row: AssinaturaRow;
        Insert: AssinaturaInsert;
        Update: AssinaturaUpdate;
        Relationships: [
          {
            foreignKeyName: "assinaturas_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "assinaturas_plano_id_fkey";
            columns: ["plano_id"];
            isOneToOne: false;
            referencedRelation: "planos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "assinaturas_endereco_id_fkey";
            columns: ["endereco_id"];
            isOneToOne: false;
            referencedRelation: "enderecos";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "assinaturas_pet_id_fkey";
            columns: ["pet_id"];
            isOneToOne: false;
            referencedRelation: "pets";
            referencedColumns: ["id"];
          },
        ];
      };
      pagamentos: {
        Row: PagamentoRow;
        Insert: PagamentoInsert;
        Update: PagamentoUpdate;
        Relationships: [
          {
            foreignKeyName: "pagamentos_assinatura_id_fkey";
            columns: ["assinatura_id"];
            isOneToOne: false;
            referencedRelation: "assinaturas";
            referencedColumns: ["id"];
          },
        ];
      };
      enderecos: {
        Row: EnderecoRow;
        Insert: EnderecoInsert;
        Update: EnderecoUpdate;
        Relationships: [
          {
            foreignKeyName: "enderecos_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      conteudo_site: {
        Row: ConteudoSiteRow;
        Insert: ConteudoSiteInsert;
        Update: ConteudoSiteUpdate;
        Relationships: [
          {
            foreignKeyName: "conteudo_site_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_logs: {
        Row: AuditLogRow;
        Insert: AuditLogInsert;
        Update: never;
        Relationships: [
          {
            foreignKeyName: "audit_logs_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      entregas: {
        Row: EntregaRow;
        Insert: EntregaInsert;
        Update: EntregaUpdate;
        Relationships: [
          {
            foreignKeyName: "entregas_assinatura_id_fkey";
            columns: ["assinatura_id"];
            isOneToOne: false;
            referencedRelation: "assinaturas";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "entregas_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      leads_tapete: {
        Row: LeadTapeteRow;
        Insert: LeadTapeteInsert;
        // leads_tapete é imutável — nenhum campo pode ser alterado via .update()
        Update: Record<string, never>;
        Relationships: [];
      };
      bling_tokens: {
        Row: BlingTokenRow;
        Insert: Omit<BlingTokenRow, "updated_at"> & { updated_at?: string };
        Update: Partial<Omit<BlingTokenRow, "id">>;
        Relationships: [];
      };
      api_keys: {
        Row: ApiKeyRow;
        Insert: ApiKeyInsert;
        Update: Partial<Omit<ApiKeyRow, "id" | "created_at">>;
        Relationships: [];
      };
      config_integracoes: {
        Row: ConfigIntegracaoRow;
        Insert: ConfigIntegracaoInsert;
        Update: ConfigIntegracaoUpdate;
        Relationships: [
          {
            foreignKeyName: "config_integracoes_updated_by_fkey";
            columns: ["updated_by"];
            isOneToOne: false;
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_admin: {
        Args: Record<string, never>;
        Returns: boolean;
      };
    };
    Enums: {
      porte_enum: PorteEnum; // migration 007: 'micro' removido
      genero_enum: GeneroEnum;
      tipo_plano_enum: TipoPlanoEnum;
      status_assinatura_enum: StatusAssinaturaEnum;
      periodicidade_enum: PeriodicidadeEnum;
      status_pagamento_enum: StatusPagamentoEnum;
      metodo_pagamento_enum: MetodoPagamentoEnum;
      status_entrega_enum: StatusEntregaEnum;
      // migration 005 acrescenta o valor 'erro_bling' ao enum acima
    };
    CompositeTypes: Record<string, never>;
  };
};

// ---------------------------------------------------------------------------
// HELPERS — tipos derivados de uso frequente
// ---------------------------------------------------------------------------

/** Assinatura com plano unido (JOIN) */
export type AssinaturaComPlano = AssinaturaRow & {
  planos: PlanoRow;
};

/** Assinatura com plano + pagamentos + entregas */
export type AssinaturaCompleta = AssinaturaComPlano & {
  pagamentos: PagamentoRow[];
  entregas: EntregaRow[];
};

/** Perfil com endereços */
export type ProfileComEnderecos = ProfileRow & {
  enderecos: EnderecoRow[];
};

/** Entrega com assinatura e plano unidos */
export type EntregaComAssinatura = EntregaRow & {
  assinaturas: AssinaturaComPlano;
};

/** Retorno do auth.getUser() do Supabase (simplificado) */
export type AuthUser = {
  id: string;
  email: string | undefined;
  app_metadata: {
    role?: "admin" | "customer";
    provider?: string;
  };
  user_metadata: {
    name?: string;
    avatar_url?: string;
  };
};

// ---------------------------------------------------------------------------
// HELPERS de negócio — créditos de envio
// ---------------------------------------------------------------------------

/** Calcula créditos_envio a partir da periodicidade contratada */
export function creditosPorPeriodicidade(p: PeriodicidadeEnum): number {
  switch (p) {
    case "mensal":
      return 1;
    case "semestral":
      return 6;
    case "anual":
      return 12;
  }
}

/** Verifica se a assinatura ainda tem créditos disponíveis */
export function temCreditoDisponivel(a: AssinaturaRow): boolean {
  return a.creditos_usados < a.creditos_envio;
}
