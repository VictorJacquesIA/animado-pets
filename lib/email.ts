/**
 * Envio de e-mails transacionais via Resend REST API.
 *
 * Usa SMTP_PASS como Resend API key e EMAIL_FROM como remetente.
 * Se SMTP_PASS não estiver configurado, loga um aviso e retorna sem erro
 * para não quebrar o fluxo principal em desenvolvimento.
 */

type SendEmailOptions = {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  attachments?: { filename: string; content: string }[];
};

export async function sendEmail(options: SendEmailOptions): Promise<void> {
  const apiKey = process.env.SMTP_PASS;
  const from =
    process.env.EMAIL_FROM ?? "Animado Pets <noreply@animadopets.com.br>";

  if (!apiKey) {
    console.warn(
      `[email] SMTP_PASS não configurado — e-mail NÃO enviado: "${options.subject}"`
    );
    return;
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      from,
      to: Array.isArray(options.to) ? options.to : [options.to],
      subject: options.subject,
      html: options.html,
      ...(options.text ? { text: options.text } : {}),
      ...(options.attachments?.length ? { attachments: options.attachments } : {}),
    }),
  });

  if (!res.ok) {
    const err = await res.text().catch(() => "");
    console.error(`[email] Falha ao enviar "${options.subject}":`, err);
  }
}

// ---------------------------------------------------------------------------
// Templates HTML reutilizáveis
// ---------------------------------------------------------------------------

const baseStyle = `
  font-family: 'Outfit', Arial, sans-serif;
  background: #FDF8FF;
  color: #2D1B2E;
  max-width: 600px;
  margin: 0 auto;
  padding: 32px 24px;
`;

const cardStyle = `
  background: #fff;
  border-radius: 24px;
  padding: 32px;
  box-shadow: 0 8px 32px rgba(255,29,142,.12);
`;

const headingStyle = `
  font-size: 24px;
  font-weight: 700;
  color: #2D1B2E;
  margin: 0 0 8px;
`;

const pStyle = `
  font-size: 15px;
  line-height: 1.6;
  color: #6B5B73;
  margin: 0 0 16px;
`;

const labelStyle = `
  font-size: 12px;
  font-weight: 600;
  color: #9C8FA3;
  text-transform: uppercase;
  letter-spacing: .05em;
`;

const valueStyle = `
  font-size: 15px;
  font-weight: 600;
  color: #2D1B2E;
`;

const btnStyle = `
  display: inline-block;
  background: #FF1D8E;
  color: #fff !important;
  font-weight: 700;
  font-size: 15px;
  padding: 12px 28px;
  border-radius: 100px;
  text-decoration: none;
  margin-top: 8px;
`;

const dividerStyle = `
  border: none;
  border-top: 1px solid #F0E8F5;
  margin: 24px 0;
`;

function logoHtml(): string {
  return `<p style="font-size:22px;font-weight:700;color:#2D1B2E;margin:0 0 24px;">
    Animado <span style="color:#FF1D8E;">Pets</span>
  </p>`;
}

function footerHtml(): string {
  return `<p style="font-size:12px;color:#9C8FA3;margin-top:32px;text-align:center;">
    © ${new Date().getFullYear()} Animado Pets · Você recebeu este e-mail por ser nosso assinante.
  </p>`;
}

/** E-mail de boas-vindas após primeira assinatura aprovada */
export function emailBoasVindas(opts: {
  nomeCliente: string;
  nomePlano: string;
  valorMensal: number;
  dataEntrega: string;
  periodicidade: string;
  dataFimFidelidade: string | null;
  appUrl: string;
}): string {
  const valorFmt = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(opts.valorMensal);

  const fidelidadeHtml =
    opts.dataFimFidelidade
      ? `<hr style="${dividerStyle}">
         <p style="${labelStyle}">Período de fidelidade</p>
         <p style="${valueStyle}">Até ${new Date(opts.dataFimFidelidade).toLocaleDateString("pt-BR")}</p>
         <p style="${pStyle}">
           Cancelamento antecipado está sujeito a multa de 50% dos meses restantes.
           Você pode cancelar sem multa após essa data.
         </p>`
      : `<p style="${pStyle}">Seu plano é <strong>mensal sem fidelidade</strong> — cancele quando quiser.</p>`;

  return `<div style="${baseStyle}">
    <div style="${cardStyle}">
      ${logoHtml()}
      <h1 style="${headingStyle}">Bem-vindo(a) à família Animado Pets! 🐾</h1>
      <p style="${pStyle}">
        Sua assinatura foi confirmada. Prepare-se para mimar seu cão com produtos
        artesanais e selecionados com carinho todo mês.
      </p>
      <hr style="${dividerStyle}">
      <p style="${labelStyle}">Plano</p>
      <p style="${valueStyle}">${opts.nomePlano} · ${opts.periodicidade}</p>
      <p style="${labelStyle}" style="margin-top:12px;">Valor mensal</p>
      <p style="${valueStyle}">${valorFmt}</p>
      <p style="${labelStyle}" style="margin-top:12px;">Previsão da 1ª entrega</p>
      <p style="${valueStyle}">${opts.dataEntrega}</p>
      ${fidelidadeHtml}
      <a href="${opts.appUrl}/dashboard" style="${btnStyle}">Acessar minha conta</a>
    </div>
    ${footerHtml()}
  </div>`;
}

/** E-mail de cancelamento com multa */
export function emailCancelamentoComMulta(opts: {
  nomeCliente: string;
  nomePlano: string;
  multaValor: number;
  dataFimFidelidade: string;
  appUrl: string;
}): string {
  const multaFmt = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(opts.multaValor);

  return `<div style="${baseStyle}">
    <div style="${cardStyle}">
      ${logoHtml()}
      <h1 style="${headingStyle}">Sua assinatura foi cancelada</h1>
      <p style="${pStyle}">
        Olá, ${opts.nomeCliente}. Recebemos a solicitação de cancelamento da sua
        assinatura <strong>${opts.nomePlano}</strong>.
      </p>
      <hr style="${dividerStyle}">
      <p style="${pStyle}">
        Como o cancelamento ocorreu durante o período de fidelidade
        (encerramento previsto em ${new Date(opts.dataFimFidelidade).toLocaleDateString("pt-BR")}),
        será cobrada uma multa de:
      </p>
      <p style="font-size:28px;font-weight:700;color:#FF1D8E;margin:8px 0 16px;">${multaFmt}</p>
      <p style="${pStyle}">
        O valor será cobrado automaticamente pelo Mercado Pago.
        Em caso de dúvidas, entre em contato conosco.
      </p>
      <a href="${opts.appUrl}/dashboard" style="${btnStyle}">Falar com suporte</a>
    </div>
    ${footerHtml()}
  </div>`;
}

/** E-mail de rastreio — enviado quando a entrega sai para transporte */
export function emailRastreio(opts: {
  nomeCliente: string;
  nomePlano: string;
  codigoRastreio: string;
  transportadora: string;
  urlRastreio: string | null;
  appUrl: string;
}): string {
  const rastreioLink = opts.urlRastreio
    ? `<a href="${opts.urlRastreio}" style="${btnStyle}">Rastrear minha box</a>`
    : `<p style="${pStyle}">
        Para rastrear, acesse o site da <strong>${opts.transportadora}</strong>
        e informe o código: <strong>${opts.codigoRastreio}</strong>
      </p>`;

  return `<div style="${baseStyle}">
    <div style="${cardStyle}">
      ${logoHtml()}
      <h1 style="${headingStyle}">Sua box saiu para entrega! 🐾</h1>
      <p style="${pStyle}">
        Olá, ${opts.nomeCliente}! Sua <strong>${opts.nomePlano}</strong>
        está a caminho e chegará em breve.
      </p>
      <hr style="${dividerStyle}">
      <p style="${labelStyle}">Transportadora</p>
      <p style="${valueStyle}">${opts.transportadora}</p>
      <p style="${labelStyle}" style="margin-top:12px;">Código de rastreio</p>
      <p style="font-size:20px;font-weight:700;color:#FF1D8E;letter-spacing:.05em;margin:4px 0 16px;">
        ${opts.codigoRastreio}
      </p>
      <hr style="${dividerStyle}">
      ${rastreioLink}
      <p style="font-size:12px;color:#9C8FA3;margin-top:16px;">
        Também é possível acompanhar pelo painel da sua conta.
      </p>
    </div>
    ${footerHtml()}
  </div>`;
}

/** E-mail de aviso de renovação (30 dias antes do fim da fidelidade) */
export function emailAvisoRenovacao(opts: {
  nomeCliente: string;
  nomePlano: string;
  valorMensal: number;
  dataFimFidelidade: string;
  novaDataFim: string;
  periodicidade: string;
  appUrl: string;
}): string {
  const valorFmt = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(opts.valorMensal);

  return `<div style="${baseStyle}">
    <div style="${cardStyle}">
      ${logoHtml()}
      <h1 style="${headingStyle}">Seu plano renova em 30 dias</h1>
      <p style="${pStyle}">
        Olá, ${opts.nomeCliente}! Seu período de fidelidade do <strong>${opts.nomePlano}</strong>
        encerra em <strong>${new Date(opts.dataFimFidelidade).toLocaleDateString("pt-BR")}</strong>.
      </p>
      <hr style="${dividerStyle}">
      <p style="${labelStyle}">Após a renovação</p>
      <p style="${valueStyle}">${opts.periodicidade} · ${valorFmt}/mês</p>
      <p style="${labelStyle}" style="margin-top:12px;">Novo período de fidelidade</p>
      <p style="${valueStyle}">Até ${new Date(opts.novaDataFim).toLocaleDateString("pt-BR")}</p>
      <hr style="${dividerStyle}">
      <p style="${pStyle}">
        Se preferir <strong>cancelar sem multa</strong>, você tem até
        <strong>${new Date(opts.dataFimFidelidade).toLocaleDateString("pt-BR")}</strong> para fazer isso
        pelo painel.
      </p>
      <a href="${opts.appUrl}/dashboard" style="${btnStyle}">Gerenciar assinatura</a>
    </div>
    ${footerHtml()}
  </div>`;
}

/** E-mail de pausa de assinatura */
export function emailPausarAssinatura(opts: {
  nomeCliente: string;
  meses: 1 | 2;
  appUrl: string;
}): string {
  const mesesStr = opts.meses === 1 ? "1 mês" : "2 meses";
  return `<div style="${baseStyle}">
    <div style="${cardStyle}">
      ${logoHtml()}
      <h1 style="${headingStyle}">Assinatura pausada por ${mesesStr} ⏸</h1>
      <p style="${pStyle}">
        Olá, ${opts.nomeCliente}! Sua solicitação de pausa foi confirmada.
      </p>
      <hr style="${dividerStyle}">
      <p style="${labelStyle}">Período de pausa</p>
      <p style="${valueStyle}">${mesesStr}</p>
      <p style="${pStyle}" style="margin-top:12px;">
        Durante a pausa <strong>não haverá cobranças nem entregas</strong>.
        Sua box retomará automaticamente após o período selecionado.
      </p>
      <p style="${pStyle}">
        Quer retomar antes do prazo? Acesse sua conta e reative quando quiser.
      </p>
      <a href="${opts.appUrl}/dashboard" style="${btnStyle}">Acessar minha conta</a>
    </div>
    ${footerHtml()}
  </div>`;
}

/** E-mail com senha temporária gerada automaticamente ao finalizar a assinatura */
export function emailSenhaTemporaria(opts: {
  nomeCliente: string;
  email: string;
  senha: string;
  appUrl: string;
}): string {
  return `<div style="${baseStyle}">
    <div style="${cardStyle}">
      ${logoHtml()}
      <h1 style="${headingStyle}">Sua conta foi criada! 🎉</h1>
      <p style="${pStyle}">
        Olá, ${opts.nomeCliente}! Sua assinatura foi registrada com sucesso.
        Abaixo estão os dados de acesso à sua conta:
      </p>
      <hr style="${dividerStyle}">
      <p style="${labelStyle}">E-mail</p>
      <p style="${valueStyle}">${opts.email}</p>
      <p style="${labelStyle}" style="margin-top:12px;">Senha temporária</p>
      <p style="font-size:22px;font-weight:700;color:#FF1D8E;letter-spacing:.08em;margin:4px 0 16px;font-family:monospace;">
        ${opts.senha}
      </p>
      <hr style="${dividerStyle}">
      <p style="${pStyle}">
        Recomendamos que você altere sua senha após o primeiro acesso,
        diretamente no painel da sua conta.
      </p>
      <a href="${opts.appUrl}/dashboard" style="${btnStyle}">Acessar minha conta</a>
    </div>
    ${footerHtml()}
  </div>`;
}

/** E-mail pós-pagamento para usuários com conta_status = 'pendente' — crie sua senha */
export function emailFinalizarCadastro(opts: {
  nomeCliente: string;
  nomePlano: string;
  link: string;
  appUrl: string;
}): string {
  return `<div style="${baseStyle}">
    <div style="${cardStyle}">
      ${logoHtml()}
      <h1 style="${headingStyle}">Assinatura confirmada! 🎉</h1>
      <p style="${pStyle}">
        Olá, ${opts.nomeCliente}! Seu pagamento foi aprovado e sua assinatura
        <strong>${opts.nomePlano}</strong> está ativa.
      </p>
      <p style="${pStyle}">
        Para acessar sua conta e acompanhar suas entregas, crie sua senha
        clicando no botão abaixo:
      </p>
      <a href="${opts.link}" style="${btnStyle}">Criar minha senha</a>
      <hr style="${dividerStyle}">
      <p style="font-size:12px;color:#9C8FA3;margin-top:8px;">
        Este link expira em 24 horas. Se você não esperava este e-mail, ignore-o.
      </p>
    </div>
    ${footerHtml()}
  </div>`;
}

/** E-mail de pagamento recusado (MP tentará novamente) */
export function emailPagamentoRecusado(opts: {
  nomeCliente: string;
  nomePlano: string;
  appUrl: string;
}): string {
  return `<div style="${baseStyle}">
    <div style="${cardStyle}">
      ${logoHtml()}
      <h1 style="${headingStyle}">Pagamento não processado</h1>
      <p style="${pStyle}">
        Olá, ${opts.nomeCliente}. Identificamos uma falha no processamento do
        pagamento da sua assinatura <strong>${opts.nomePlano}</strong>.
      </p>
      <hr style="${dividerStyle}">
      <p style="${pStyle}">
        O Mercado Pago tentará processar o pagamento novamente automaticamente
        nos próximos dias. Certifique-se de que seu cartão está válido e com
        limite disponível.
      </p>
      <p style="${pStyle}">
        Se o problema persistir, você pode atualizar seu cartão diretamente
        no aplicativo do Mercado Pago.
      </p>
      <a href="${opts.appUrl}/dashboard" style="${btnStyle}">Verificar minha assinatura</a>
    </div>
    ${footerHtml()}
  </div>`;
}

/** E-mail de resumo do ciclo para o admin (dia 10 e atualizações) */
export function emailAdminListaCiclo(opts: {
  cicloDisplay: string;
  total: number;
  porPorte: Record<string, number>;
  porPlano: Record<string, number>;
  novosMensalistas?: number;
}): string {
  const porPorteHtml = Object.entries(opts.porPorte)
    .map(([k, v]) => `<li><strong>${k}</strong>: ${v}</li>`)
    .join("");
  const porPlanoHtml = Object.entries(opts.porPlano)
    .map(([k, v]) => `<li><strong>${k}</strong>: ${v}</li>`)
    .join("");

  const novosHtml = opts.novosMensalistas
    ? `<p style="${pStyle}"><strong>+${opts.novosMensalistas} mensalistas</strong> novos desde a última atualização.</p>`
    : "";

  return `<div style="${baseStyle}">
    <div style="${cardStyle}">
      ${logoHtml()}
      <h1 style="${headingStyle}">Relatório do ciclo ${opts.cicloDisplay}</h1>
      ${novosHtml}
      <hr style="${dividerStyle}">
      <p style="${labelStyle}">Total de entregas</p>
      <p style="${valueStyle}">${opts.total}</p>
      <p style="${labelStyle}" style="margin-top:12px;">Por plano</p>
      <ul style="margin:4px 0 16px;padding-left:20px;color:#2D1B2E;">${porPlanoHtml}</ul>
      <p style="${labelStyle}">Por porte</p>
      <ul style="margin:4px 0 0;padding-left:20px;color:#2D1B2E;">${porPorteHtml}</ul>
      <hr style="${dividerStyle}">
      <p style="font-size:12px;color:#9C8FA3;">CSV com lista completa em anexo.</p>
    </div>
  </div>`;
}

/** E-mail de conclusão do ciclo dia 20 para o admin */
export function emailAdminCiclo20(opts: {
  cicloDisplay: string;
  total: number;
  sucesso: number;
  erros: number;
}): string {
  const errosHtml = opts.erros > 0
    ? `<p style="${pStyle}"><strong style="color:#EF4444;">${opts.erros} falha(s)</strong> — verifique o painel admin para reprocessar.</p>`
    : `<p style="${pStyle}">Sem falhas! Todos os pedidos foram criados com sucesso.</p>`;

  return `<div style="${baseStyle}">
    <div style="${cardStyle}">
      ${logoHtml()}
      <h1 style="${headingStyle}">Ciclo ${opts.cicloDisplay} — pedidos criados</h1>
      <hr style="${dividerStyle}">
      <p style="${labelStyle}">Total processado</p>
      <p style="${valueStyle}">${opts.total}</p>
      <p style="${labelStyle}" style="margin-top:12px;">Pedidos criados no Bling</p>
      <p style="${valueStyle}" style="color:#4CAF7D;">${opts.sucesso}</p>
      ${errosHtml}
    </div>
  </div>`;
}

/** E-mail de cancelamento sem multa (após período de fidelidade ou mensal) */
export function emailCancelamentoSemMulta(opts: {
  nomeCliente: string;
  nomePlano: string;
  appUrl: string;
}): string {
  return `<div style="${baseStyle}">
    <div style="${cardStyle}">
      ${logoHtml()}
      <h1 style="${headingStyle}">Assinatura cancelada</h1>
      <p style="${pStyle}">
        Olá, ${opts.nomeCliente}. Sua assinatura <strong>${opts.nomePlano}</strong>
        foi cancelada com sucesso. Sentiremos sua falta! 🐾
      </p>
      <hr style="${dividerStyle}">
      <p style="${pStyle}">
        Se mudar de ideia, você pode assinar novamente a qualquer momento.
        Seu histórico e os dados do seu cão ficam salvos na sua conta.
      </p>
      <a href="${opts.appUrl}/#planos" style="${btnStyle}">Ver planos</a>
    </div>
    ${footerHtml()}
  </div>`;
}
