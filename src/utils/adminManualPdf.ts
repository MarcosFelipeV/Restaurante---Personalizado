import { jsPDF } from 'jspdf';
import type { StoreSettings } from '../types';

function hexToRgb(hex: string): [number, number, number] {
  const clean = (hex || '#C83E1B').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [200, 62, 27];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function slugifyFileName(text: string): string {
  return (
    text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'aplicativo'
  );
}

interface GuideSection {
  number: string;
  title: string;
  summary: string;
  steps: string[];
  tip?: string;
}

interface TroubleshootingItem {
  code: string;
  problem: string;
  cause: string;
  solution: string[];
}

export function buildAdminManualPdf(settings?: Partial<StoreSettings>): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2;
  const bottomMargin = 20;

  const brandHex = settings?.theme?.primary || '#C83E1B';
  const [br, bg, bb] = hexToRgb(brandHex);
  const accentHex = settings?.theme?.accent || '#1E7A46';
  const [ar, ag, ab] = hexToRgb(accentHex);

  const appTitle = settings?.appName?.trim() || 'Aplicativo Comercial Personalizável';
  const companyName = settings?.name?.trim() || 'Seu Negócio';
  const unitLabel = settings?.labels?.tableUnitLabel?.trim() || 'Mesa';
  const catalogLabel = settings?.labels?.catalogLabel?.trim() || 'Catálogo';
  const dateLabel = new Date().toLocaleDateString('pt-BR');

  let y = 0;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > pageHeight - bottomMargin) {
      doc.addPage();
      y = 22;
    }
  };

  const drawPartBanner = (partTag: string, title: string, subtitle: string, rgb: [number, number, number]) => {
    ensureSpace(26);
    doc.setFillColor(rgb[0], rgb[1], rgb[2]);
    doc.roundedRect(marginX, y, contentWidth, 20, 3, 3, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(partTag.toUpperCase(), marginX + 5, y + 6.2);

    doc.setFontSize(13.5);
    doc.text(title, marginX + 5, y + 12.6);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(subtitle, marginX + 5, y + 17.5);

    y += 26;
  };

  const drawGuideSection = (sec: GuideSection) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    const summaryLines = doc.splitTextToSize(sec.summary, contentWidth - 4);
    const estimatedHeight = 14 + summaryLines.length * 4.4 + sec.steps.length * 6.5 + (sec.tip ? 14 : 0);
    ensureSpace(Math.min(estimatedHeight, 52));

    // Section heading with numbered badge
    doc.setFillColor(br, bg, bb);
    doc.roundedRect(marginX, y, 10.5, 6.2, 1.5, 1.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(sec.number, marginX + 5.25, y + 4.3, { align: 'center' });

    doc.setTextColor(23, 23, 23);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.text(sec.title, marginX + 13.5, y + 4.6);
    y += 9;

    // Summary paragraph
    doc.setTextColor(82, 82, 78);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.3);
    summaryLines.forEach((line: string) => {
      ensureSpace(5);
      doc.text(line, marginX + 1, y);
      y += 4.3;
    });
    y += 1.5;

    // Bullet steps
    sec.steps.forEach((step) => {
      const wrapped = doc.splitTextToSize(step, contentWidth - 7);
      ensureSpace(wrapped.length * 4.3 + 2);
      doc.setFillColor(br, bg, bb);
      doc.circle(marginX + 2.5, y - 1.2, 0.9, 'F');
      doc.setTextColor(35, 35, 33);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.2);
      wrapped.forEach((wLine: string, idx: number) => {
        doc.text(wLine, marginX + 6, y + idx * 4.3);
      });
      y += wrapped.length * 4.3 + 1.5;
    });

    if (sec.tip) {
      const tipLines = doc.splitTextToSize(`Dica prática: ${sec.tip}`, contentWidth - 10);
      const boxH = tipLines.length * 4.2 + 5.5;
      ensureSpace(boxH + 3);
      doc.setFillColor(246, 246, 242);
      doc.setDrawColor(220, 220, 212);
      doc.roundedRect(marginX + 1, y, contentWidth - 2, boxH, 2, 2, 'FD');
      doc.setFillColor(ar, ag, ab);
      doc.rect(marginX + 1, y, 1.8, boxH, 'F');

      doc.setTextColor(45, 55, 48);
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.7);
      tipLines.forEach((tLine: string, idx: number) => {
        doc.text(tLine, marginX + 6, y + 4.8 + idx * 4.2);
      });
      y += boxH + 3;
    }

    y += 3.5;
  };

  const drawTroubleshootingCard = (item: TroubleshootingItem) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const titleLines = doc.splitTextToSize(`${item.code} — ${item.problem}`, contentWidth - 10);
    const causeLines = doc.splitTextToSize(`Causa provável: ${item.cause}`, contentWidth - 10);
    const solWrapped = item.solution.map((s) => doc.splitTextToSize(s, contentWidth - 15));
    const solHeight = solWrapped.reduce((acc, lines) => acc + lines.length * 4.1 + 1.2, 0);
    const cardHeight = 7 + titleLines.length * 4.8 + causeLines.length * 4.1 + solHeight + 6;

    ensureSpace(cardHeight + 3);

    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(224, 224, 218);
    doc.roundedRect(marginX, y, contentWidth, cardHeight, 2.5, 2.5, 'FD');

    // Left accent strip
    doc.setFillColor(br, bg, bb);
    doc.rect(marginX, y, 2, cardHeight, 'F');

    let cy = y + 5.8;

    // Problem title
    doc.setTextColor(23, 23, 23);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.2);
    titleLines.forEach((line: string) => {
      doc.text(line, marginX + 5.5, cy);
      cy += 4.8;
    });

    // Cause
    doc.setTextColor(125, 45, 25);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.7);
    causeLines.forEach((line: string) => {
      doc.text(line, marginX + 5.5, cy);
      cy += 4.1;
    });
    cy += 1.2;

    // Solution steps
    doc.setTextColor(35, 35, 33);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.9);
    solWrapped.forEach((lines: string[], stepIdx: number) => {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(ar, ag, ab);
      doc.text(`${stepIdx + 1}.`, marginX + 5.5, cy);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(35, 35, 33);
      lines.forEach((line: string, lIdx: number) => {
        doc.text(line, marginX + 10.5, cy + lIdx * 4.1);
      });
      cy += lines.length * 4.1 + 1.2;
    });

    y += cardHeight + 4;
  };

  /* ======================= COVER / PAGE 1 HEADER ======================= */
  doc.setFillColor(23, 23, 23);
  doc.rect(0, 0, pageWidth, 56, 'F');
  doc.setFillColor(br, bg, bb);
  doc.rect(0, 56, pageWidth, 3.2, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('MANUAL OFICIAL DO ADMINISTRADOR', marginX, 16);

  doc.setFontSize(20);
  const heroTitle = doc.splitTextToSize('Guia de Uso e Solução de Problemas', contentWidth);
  doc.text(heroTitle, marginX, 27);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.setTextColor(225, 225, 220);
  doc.text(`${appTitle}  |  ${companyName}`, marginX, 39);

  doc.setFontSize(8.8);
  doc.setTextColor(185, 185, 178);
  doc.text(
    `Documento atualizado em ${dateLabel}  •  Aplicativo Web Instalável (PWA para iPhone, Android e Computador)`,
    marginX,
    48
  );

  y = 67;

  // Quick summary box
  doc.setFillColor(249, 249, 247);
  doc.setDrawColor(228, 228, 222);
  doc.roundedRect(marginX, y, contentWidth, 31, 3, 3, 'FD');

  doc.setTextColor(23, 23, 23);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('O que você encontra neste manual:', marginX + 5, y + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(65, 65, 61);
  doc.text(
    '• Parte 1 — Forma de uso do aplicativo: passo a passo completo para configurar marca, catálogo, preços,',
    marginX + 5,
    y + 13.5
  );
  doc.text(
    `  ${unitLabel.toLowerCase()}s com QR Code, horários, cupons, pedidos, usuários, backup e instalação no celular.`,
    marginX + 5,
    y + 18.2
  );
  doc.text(
    '• Parte 2 — Como resolver problemas: guia rápido de diagnóstico e correção para dúvidas comuns de acesso,',
    marginX + 5,
    y + 23.6
  );
  doc.text(
    '  horários, fotos, sincronização, cupons, QR Codes, impressão e manutenção preventiva.',
    marginX + 5,
    y + 28.3
  );

  y += 38;

  /* ======================= PART 1: HOW TO USE ======================= */
  drawPartBanner(
    'Parte 1 de 2',
    'Forma de Uso do Aplicativo',
    'Tudo o que o administrador precisa para personalizar e operar o negócio no dia a dia.',
    [br, bg, bb]
  );

  const usageSections: GuideSection[] = [
    {
      number: '1.1',
      title: 'Primeiro acesso e segurança da conta administrativa',
      summary:
        'O aplicativo utiliza um sistema prático de identificação com 2 nomes livres (Primeiro Nome e Último Nome) + senha numérica (PIN) de 4 dígitos. Não é necessário e-mail complexo ou senha longa.',
      steps: [
        'Toque em "Entrar" no topo da tela e informe o Primeiro Nome, Último Nome e o PIN de 4 dígitos da conta administradora.',
        'Ao entrar como administrador, o botão "Painel Admin" aparece no cabeçalho para alternar entre a gestão e a visão do cliente ("Ver como cliente").',
        'Logo após receber o aplicativo, altere o nome e o PIN padrão usando a "Configuração guiada" (passo 5) ou a aba "Usuários".',
        'Você pode cadastrar quantos clientes e administradores quiser. Nomes repetidos são permitidos desde que usem PINs diferentes.',
      ],
      tip: 'Cadastre pelo menos 2 contas de administrador (ex.: proprietário e gerente) para nunca perder acesso caso esqueça um PIN.',
    },
    {
      number: '1.2',
      title: 'Configuração guiada em 5 passos (Personalização rápida)',
      summary:
        'No topo do Painel Admin, o botão "Configuração guiada" abre um assistente completo que adapta todo o aplicativo ao seu ramo em poucos minutos.',
      steps: [
        'Passo 1 — Ramo de atividade: escolha entre Alimentação/Restaurante, Loja/Comércio, Clínica/Salão/Bem-estar ou Escritório/Profissional Liberal (opcionalmente carregando um catálogo inicial pronto).',
        'Passo 2 — Identidade e marca: defina o nome do aplicativo, nome da empresa, título de boas-vindas, descrição e paleta de cores.',
        'Passo 3 — Imagens e vitrine: envie seu logotipo do cabeçalho, imagem de capa e tela de carregamento (Splash Screen) ou escolha na galeria pronta.',
        'Passo 4 — Contatos e regras: preencha WhatsApp, telefone, endereço, chave Pix, taxas de entrega e canais de atendimento ativos.',
        'Passo 5 — Conta do administrador: personalize seu nome e PIN de 4 dígitos e clique em "Concluir configuração".',
      ],
      tip: 'Você pode reabrir o assistente ou editar qualquer detalhe individualmente depois sem perder seus pedidos nem seus produtos.',
    },
    {
      number: '1.3',
      title: 'Personalização visual completa (Aba "Personalizar")',
      summary:
        'Permite controlar toda a aparência que o cliente enxerga na vitrine, mantendo sua marca em evidência.',
      steps: [
        'Logotipo e cabeçalho: envie o logo em JPG, PNG ou WebP (ou cole um link HTTPS) e escolha se deseja exibir o logotipo ao lado do nome.',
        'Paleta de cores: selecione uma das 6 paletas prontas ou ajuste manualmente cor principal, destaque, fundo, cartões e texto com prévia instantânea.',
        'Capa e banners promocionais: troque a foto principal da vitrine e crie/edite banners clicáveis que levam o cliente direto para ofertas ou categorias.',
        'Tela de carregamento (Splash Screen): ative ou desative a tela inicial animada, troque imagem, cores, frase de boas-vindas e teste clicando em "Testar tela".',
        'Textos e rótulos do nicho: personalize nomes das abas e botões (ex.: Cardápio/Catálogo/Serviços, Mesa/Sala/Balcão, Carrinho/Agendamento).',
      ],
    },
    {
      number: '1.4',
      title: `Gestão de ${catalogLabel.toLowerCase()}, preços e categorias (Abas "Catálogo" e "Categorias")`,
      summary:
        'Adicione, altere ou remova produtos e serviços a qualquer momento com reflexo imediato para os clientes.',
      steps: [
        'Novo item: na aba "Catálogo", clique em "Novo produto ou serviço", informe nome, categoria, tipo (Produto ou Serviço), descrição, preço normal e preço promocional (opcional).',
        'Fotos e adicionais: envie foto direto do celular (o sistema redimensiona e otimiza automaticamente), escolha da galeria pronta e inclua adicionais opcionais pagos.',
        'Ações rápidas na lista: use os botões de cada linha para Pausar/Ativar, marcar como Destaque (estrela), Duplicar item, Editar, Remover oferta ou Excluir.',
        'Reajuste de preços em massa: clique em "Reajustar preços", escolha uma categoria ou todo o catálogo e aplique um percentual positivo (aumento) ou negativo (desconto).',
        'Categorias: na aba "Categorias", crie seções, renomeie, oculte temporariamente (ícone de olho) ou reordene com as setas para cima e para baixo.',
      ],
    },
    {
      number: '1.5',
      title: 'Gestão de pedidos e operação diária (Abas "Visão geral" e "Pedidos")',
      summary:
        'Centralize todo o atendimento sem depender de conversas soltas em aplicativos de terceiros.',
      steps: [
        'Visão geral: acompanhe faturamento, ticket médio, pedidos ativos, unidades em uso, chamados abertos e itens mais vendidos (filtrando por Hoje, 7 dias ou Tudo).',
        'Fila de pedidos: avance cada pedido com um clique na sequência Recebido -> Em preparo -> Pronto -> Concluído, ou cancele quando necessário.',
        'Pedido manual: clique em "Novo pedido manual" na aba "Pedidos" para registrar vendas feitas por telefone ou direto no balcão.',
        'Detalhes, impressão e Excel: clique em um pedido para ajustar forma de pagamento/observações, imprima a comanda ou clique em "Exportar CSV" para abrir o histórico no Excel.',
      ],
    },
    {
      number: '1.6',
      title: `Controle de ${unitLabel.toLowerCase()}s e QR Codes (Aba "Unidades e QR")`,
      summary:
        'Ideal para atendimento presencial em mesas, salas, cabines ou balcões com identificação automática.',
      steps: [
        `Quantidade de ${unitLabel.toLowerCase()}s: digite o número desejado (de 1 a 60) e clique em "Aplicar" para adicionar ou reduzir unidades.`,
        'Personalização e status: clique em cada unidade para editar setor/área, capacidade e status (Livre, Ocupada, Reservada ou Pedindo conta).',
        'Fechamento de conta e chamados: acompanhe o total consumido por unidade, resolva chamados de clientes com um clique e encerre a conta ao finalizar o atendimento.',
        'Impressão de QR Codes: clique em "Imprimir todos os QR Codes" para gerar a folha pronta com o link exclusivo de cada unidade (?mesa=1, ?mesa=2, etc.).',
      ],
      tip: 'Sempre gere e imprima os QR Codes a partir do link público final (já hospedado na Vercel, Netlify ou Firebase Hosting).',
    },
    {
      number: '1.7',
      title: 'Cupons de desconto (Aba "Cupons")',
      summary:
        'Crie campanhas promocionais para fidelizar clientes e aumentar o valor médio dos pedidos.',
      steps: [
        'Informe o código do cupom (ex.: BEMVINDO10 ou SEXTA15), escolha entre Percentual (%) ou Valor fixo (R$) e defina o pedido mínimo.',
        'Preencha uma descrição curta da regra e clique em "Criar cupom".',
        'Pause, ative, edite ou exclua qualquer cupom quando encerrar a promoção.',
      ],
    },
    {
      number: '1.8',
      title: 'Horários de funcionamento, contatos e regras (Aba "Regras e contatos")',
      summary:
        'Defina quando o estabelecimento aceita pedidos, formas de pagamento e políticas comerciais.',
      steps: [
        'Abertura e fechamento: use o botão rápido no topo ("Aberto / Fechado") para pausar ou liberar na hora, ou ative o modo "Automático" configurando os dias da semana e horários (inclusive turnos que viram a madrugada, como 18:00 às 02:00).',
        'Canais e taxas: ative ou desative atendimento presencial, retirada e entrega; configure taxa de entrega, pedido mínimo, taxa de serviço (%) e valor para frete grátis.',
        'Pagamentos e contatos: escolha quais meios aceitar (Pix, Cartão, Dinheiro), cadastre sua chave Pix e titular, telefone, WhatsApp, Instagram, e-mail e endereço.',
        'Regras de uso: configure se o cliente precisa entrar com nome/PIN para pedir, se cupons, observações, chamado de atendente e envio para WhatsApp ficam ativos.',
      ],
    },
    {
      number: '1.9',
      title: 'Backup do banco de dados e instalação no celular (PWA)',
      summary:
        'Seus dados ficam gravados de forma persistente no navegador (IndexedDB com cópia de segurança automática) e podem ser exportados a qualquer momento.',
      steps: [
        'Exportar backup: em "Regras e contatos" -> "Banco de dados e backup", clique em "Exportar backup (JSON)" para baixar um arquivo com todo o catálogo, configurações, usuários e pedidos.',
        'Restaurar ou migrar de aparelho: clique em "Importar backup (JSON)" no novo dispositivo e selecione o arquivo salvo.',
        'Instalação no iPhone (Safari): abra o link público HTTPS no Safari, toque em Compartilhar (quadrado com seta) e depois em "Adicionar à Tela de Início".',
        'Instalação no Android (Chrome): abra o link público HTTPS no Chrome e toque em "Instalar aplicativo" no banner ou no menu de três pontos.',
      ],
    },
  ];

  usageSections.forEach((sec) => drawGuideSection(sec));

  /* ======================= PART 2: TROUBLESHOOTING ======================= */
  doc.addPage();
  y = 20;

  drawPartBanner(
    'Parte 2 de 2',
    'Como Resolver Problemas que Possam Surgir',
    'Diagnóstico direto e passos seguros para corrigir qualquer situação sem perder dados.',
    [ar, ag, ab]
  );

  const troubleshootingItems: TroubleshootingItem[] = [
    {
      code: '2.1',
      problem: 'Esqueci o PIN ou não consigo entrar no Painel Administrativo',
      cause: 'Digitação incorreta do nome/PIN ou troca recente das credenciais sem anotação.',
      solution: [
        'Verifique se o Primeiro Nome e o Último Nome estão corretos (o sistema ignora maiúsculas e acentos, mas os dois nomes precisam corresponder ao cadastro).',
        'Se houver outro administrador cadastrado, peça para ele entrar na aba "Usuários", clicar no botão "PIN" ao lado do seu nome e definir um novo PIN de 4 dígitos.',
        'Caso seja o único administrador e não lembre o PIN, importe seu último arquivo de backup JSON ou, em último caso, limpe os dados do site no navegador para restaurar o acesso padrão (faça isso apenas se tiver backup).',
      ],
    },
    {
      code: '2.2',
      problem: 'O aplicativo mostra "Fechado" mesmo dentro do horário de atendimento',
      cause: 'Interruptor manual pausado, dia desmarcado na grade semanal ou relógio do aparelho incorreto.',
      solution: [
        'Verifique o botão no canto superior direito do Painel Admin: se estiver vermelho ("Fechado · Abrir"), clique nele para reabrir imediatamente.',
        'Na aba "Regras e contatos", confira se o modo está em "Manual" ou "Automático". No modo Automático, garanta que o dia atual está marcado como aberto e que o horário de abertura é diferente do horário de fechamento.',
        'Confirme se a data e o fuso horário do celular/computador estão corretos, pois o modo automático usa o relógio local.',
      ],
    },
    {
      code: '2.3',
      problem: 'A foto do produto, logo ou capa não aparece ou deu erro ao enviar',
      cause: 'Arquivo em formato não suportado (ex.: HEIC/PDF) ou link externo inválido/bloqueado.',
      solution: [
        'Envie imagens nos formatos padrão JPG, PNG ou WebP. O aplicativo redimensiona e comprime a foto automaticamente para economizar espaço.',
        'Se colou um link (URL) da internet, teste se ele abre normalmente no navegador e termina com uma imagem real via HTTPS. Se falhar, baixe a foto para o aparelho e use o botão "Enviar foto".',
        'Caso queira limpar a imagem atual, clique em "Remover foto" antes de enviar a nova ou escolher uma opção da "Galeria pronta".',
      ],
    },
    {
      code: '2.4',
      problem: 'Alterei preços, cores ou textos mas outro celular ainda vê a versão antiga',
      cause: 'O banco de dados local é armazenado no dispositivo/navegador atual e o PWA utiliza cache offline.',
      solution: [
        'No mesmo aparelho e navegador, outras abas sincronizam automaticamente em segundos. Se ainda aparecer antigo, recarregue a página.',
        'Para levar todas as configurações e catálogo atualizado para outro computador ou celular da equipe, clique em "Exportar backup (JSON)" no aparelho principal e use "Importar backup (JSON)" no outro.',
        'Após publicar uma nova versão do aplicativo na Vercel, Netlify ou Firebase, feche e abra novamente o app instalado no celular para o Service Worker baixar a atualização.',
      ],
    },
    {
      code: '2.5',
      problem: 'Cupom de desconto não aplica ou opção de Entrega não aparece para o cliente',
      cause: 'Cupom pausado, valor mínimo não atingido ou canal/regra desativado nas configurações.',
      solution: [
        'Na aba "Cupons", confirme se o cupom está com status "Ativo" e se o subtotal do carrinho atingiu o valor mínimo configurado.',
        'Na aba "Regras e contatos", verifique se "Permitir cupons de desconto" está ativado.',
        'Se a entrega não aparecer ou bloquear o envio, confira se "Entrega" está marcada em Canais de atendimento e se o pedido atingiu o "Pedido mínimo para entrega".',
      ],
    },
    {
      code: '2.6',
      problem: 'O QR Code da mesa/sala abre página de erro ou não marca a unidade certa',
      cause: 'QR Code impresso antes da publicação oficial (link temporário) ou número de unidade reduzido depois.',
      solution: [
        'Abra o aplicativo já publicado no seu endereço definitivo HTTPS (ex.: suaempresa.vercel.app ou domínio próprio) antes de imprimir os QR Codes.',
        'Na aba "Unidades e QR", confirme se o número daquela unidade existe na lista atual e gere a folha novamente clicando em "Imprimir todos os QR Codes".',
        'Teste lendo um QR Code com a câmera do celular: o link deve abrir o app com ?mesa=NUMERO e selecionar a unidade automaticamente.',
      ],
    },
    {
      code: '2.7',
      problem: 'Cliente não consegue instalar o aplicativo na tela inicial do iPhone ou Android',
      cause: 'Acesso por navegador interno (Instagram/WhatsApp), link sem HTTPS ou navegador incompatível no iOS.',
      solution: [
        'Garanta que o link compartilhado é o endereço público com HTTPS (Firebase Hosting, Vercel ou Netlify).',
        'No iPhone, oriente o cliente a abrir o link obrigatoriamente no Safari (tocando em "Abrir no navegador" caso tenha clicado dentro do WhatsApp ou Instagram) e usar Compartilhar -> Adicionar à Tela de Início.',
        'No Android, oriente a abrir no Google Chrome, tocar no menu de três pontos no canto superior direito e selecionar "Instalar aplicativo" ou "Adicionar à tela inicial".',
      ],
    },
    {
      code: '2.8',
      problem: 'Erro ao importar arquivo JSON ou lentidão por excesso de fotos pesadas',
      cause: 'Arquivo selecionado não é um backup válido do aplicativo ou armazenamento do navegador próximo do limite.',
      solution: [
        'Importe apenas arquivos .json gerados pelo botão "Exportar backup (JSON)". O sistema valida e corrige automaticamente backups de versões anteriores, garantindo que sempre exista um administrador ativo.',
        'Se o navegador acusar espaço cheio, remova produtos duplicados ou pedidos muito antigos já exportados em CSV e reenvie imagens usando o botão "Enviar foto" (que comprime automaticamente).',
        'Mantenha sempre uma cópia do backup JSON salva no Google Drive, computador ou pendrive.',
      ],
    },
    {
      code: '2.9',
      problem: 'Impressão da comanda ou folha de QR Codes sai cortada ou desalinhada',
      cause: 'Configuração de margens, escala ou gráficos de fundo da janela de impressão do sistema.',
      solution: [
        'Na tela de impressão do navegador, escolha orientação "Retrato", escala "100%" (ou "Ajustar à página") e ative a opção "Gráficos de fundo".',
        'Se preferir imprimir em gráfica ou enviar por mensagem, escolha "Salvar como PDF" como destino da impressão.',
      ],
    },
  ];

  troubleshootingItems.forEach((item) => drawTroubleshootingCard(item));

  /* ======================= PREVENTIVE CHECKLIST BOX ======================= */
  const checklist = [
    'Faça um "Exportar backup (JSON)" pelo menos 1 vez por semana e guarde fora do celular.',
    'Mantenha no mínimo 2 contas com perfil de Administrador cadastradas na aba "Usuários".',
    'Revise periodicamente itens pausados, promoções antigas e horários especiais de feriados.',
    'Sempre que alterar o endereço de hospedagem (domínio), reimprima a folha de QR Codes.',
  ];
  const clHeight = 14 + checklist.length * 5.8;
  ensureSpace(clHeight + 6);

  doc.setFillColor(242, 248, 244);
  doc.setDrawColor(ar, ag, ab);
  doc.roundedRect(marginX, y, contentWidth, clHeight, 3, 3, 'FD');

  doc.setTextColor(ar, ag, ab);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('Checklist de Manutenção Preventiva (Operação Contínua)', marginX + 5, y + 7.2);

  doc.setTextColor(30, 45, 35);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  checklist.forEach((line, idx) => {
    doc.text(`[ ]  ${line}`, marginX + 5.5, y + 13.5 + idx * 5.5);
  });

  /* ======================= RUNNING HEADERS & FOOTERS ======================= */
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    if (p > 1) {
      doc.setDrawColor(230, 230, 224);
      doc.line(marginX, 13.5, pageWidth - marginX, 13.5);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(110, 110, 104);
      doc.text(`MANUAL DO ADMINISTRADOR  •  ${appTitle.toUpperCase()}`, marginX, 10.5);
      doc.setFont('helvetica', 'normal');
      doc.text(companyName, pageWidth - marginX, 10.5, { align: 'right' });
    }

    doc.setDrawColor(230, 230, 224);
    doc.line(marginX, pageHeight - 13, pageWidth - marginX, pageHeight - 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 120, 114);
    doc.text('Guia prático de operação e suporte do administrador', marginX, pageHeight - 8.5);
    doc.setFont('helvetica', 'bold');
    doc.text(`Página ${p} de ${totalPages}`, pageWidth - marginX, pageHeight - 8.5, { align: 'right' });
  }

  return doc;
}

export function downloadAdminManualPdf(settings?: Partial<StoreSettings>): void {
  const doc = buildAdminManualPdf(settings);
  const slug = slugifyFileName(settings?.appName || settings?.name || 'administrador');
  doc.save(`manual-administrador-${slug}.pdf`);
}
