import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Mail, ShieldCheck } from "lucide-react";
import { InstitutionalLayout } from "@/components/InstitutionalLayout";
import {
  CONTACT_EMAIL,
  CONTACT_EMAIL_URL,
  CONTACT_WHATSAPP_DISPLAY,
  CONTACT_WHATSAPP_URL,
  WhatsAppIcon,
} from "@/components/FloatingContact";

const SITE_ORIGIN = "https://vector.ecomindsx.com.br";

export const Route = createFileRoute("/privacidade")({
  head: () => ({
    meta: [
      {
        title: "Política de Privacidade, LGPD e Termos de Uso | Vector-X EcomindsX",
      },
      {
        name: "description",
        content:
          "Política de Privacidade em conformidade com a LGPD (Lei nº 13.709/2018) e Termos de Uso da plataforma Vector-X by EcomindsX.",
      },
      { property: "og:url", content: `${SITE_ORIGIN}/privacidade` },
    ],
    links: [{ rel: "canonical", href: `${SITE_ORIGIN}/privacidade` }],
  }),
  component: PrivacidadePage,
});

function PrivacidadePage() {
  return (
    <InstitutionalLayout>
      <article className="mx-auto max-w-4xl py-10 sm:py-16 space-y-8">
        <header className="rounded-3xl border border-[#DCE4DF] bg-gradient-to-br from-[#F7FAF8] via-white to-[#EEF5EF] p-6 sm:p-8 shadow-2xs">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#3A7D5E]/25 bg-[#EBF3EE] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#255841]">
            <ShieldCheck className="size-3.5 text-[#3A7D5E]" />
            Conformidade LGPD · Lei nº 13.709/2018
          </span>
          <h1 className="mt-3 text-display text-3xl font-semibold leading-tight text-[#18221F] sm:text-4xl">
            Política de Privacidade e Termos de Uso
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#52605B]">
            Transparência sobre como a <strong className="text-[#18221F]">EcomindsX</strong>{" "}
            (plataforma <strong className="text-[#18221F]">Vector-X</strong>) trata dados pessoais e
            quais são as condições de uso dos diagnósticos bioclimáticos e relatórios técnicos.
          </p>
          <p className="mt-2 font-mono text-[11px] text-[#5E6B65]">
            Última atualização: janeiro de 2027
          </p>
        </header>

        <div className="space-y-6 rounded-3xl border border-[#DCE4DF] bg-white p-6 sm:p-8 shadow-2xs text-sm leading-relaxed text-[#35473F]">
          <section className="space-y-2">
            <h2 className="text-display text-xl font-semibold text-[#18221F]">
              1. Controladora e Canal do Encarregado (DPO)
            </h2>
            <p>
              A plataforma <strong>Vector-X</strong> (vector.ecomindsx.com.br) é operada pela{" "}
              <strong>EcomindsX</strong>. Para exercer qualquer direito previsto na LGPD (acesso,
              correção, portabilidade ou exclusão de dados), entre em contato diretamente pelo
              e-mail{" "}
              <a
                href={CONTACT_EMAIL_URL}
                className="font-semibold text-[#255841] underline hover:opacity-80"
              >
                {CONTACT_EMAIL}
              </a>{" "}
              ou pelo WhatsApp{" "}
              <a
                href={CONTACT_WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#255841] underline hover:opacity-80"
              >
                {CONTACT_WHATSAPP_DISPLAY}
              </a>
              .
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-display text-xl font-semibold text-[#18221F]">
              2. Minimização de Dados: o que coletamos (e o que NÃO coletamos)
            </h2>
            <p>
              Seguimos o princípio da minimização (Art. 6º, III da LGPD): coletamos apenas o
              estritamente necessário para entregar o estudo solicitado.
            </p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong>Navegar pelo site (clima, guias, laboratório, notícias e alertas):</strong>{" "}
                acesso aberto e sem cadastro. Contamos as visitas de forma agregada, sem cookies e
                sem identificar quem visita.
              </li>
              <li>
                <strong>Ficha climática em PDF:</strong> para baixar, pedimos nome, e-mail e
                perfil (arquiteto, proprietário etc.). Guardamos também a cidade consultada, para
                podermos responder ao seu contato.
              </li>
              <li>
                <strong>PDF do comparador de materiais:</strong> pedimos nome, e-mail e cidade
                e, se você quiser informar, a fachada. Guardamos também os
                materiais comparados e a data do seu consentimento.
              </li>
              <li>
                <strong>WhatsApp é opcional:</strong> nos dois PDFs, falamos com você por e-mail. Só
                pedimos o telefone, e só chamamos no WhatsApp, se você marcar a caixinha que
                autoriza isso.
              </li>
              <li>
                <strong>Estudo Solar 3D:</strong> tratamos o
                endereço/coordenada informada para o estudo solar, parâmetros técnicos do imóvel
                (andar, fachada, nome do projeto) e o código de acesso, quando houver.
              </li>
              <li>
                <strong>Personalização White-Label (Logo, Nome do Escritório e CAU/CREA/CRECI):</strong>{" "}
                esses dados são armazenados localmente no navegador do próprio usuário
                exclusivamente para compor o PDF A4.
              </li>
              <li>
                <strong>O que NÃO solicitamos no site:</strong> não pedimos CPF, RG, dados
                bancários, cartão de crédito nem senhas pessoais na plataforma.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-display text-xl font-semibold text-[#18221F]">
              3. Base Legal e Compartilhamento Técnico
            </h2>
            <p>
              O tratamento ocorre com base na execução de contrato ou procedimentos preliminares
              solicitados pelo titular (Art. 7º, V da LGPD) e no legítimo interesse técnico para
              segurança da plataforma. Quando você pede um PDF, seu contato também chega à nossa equipe por
              uma mensagem interna de WhatsApp, para podermos responder. Para gerar os cálculos solares e climáticos, apenas as{" "}
              <strong>coordenadas geográficas do imóvel</strong> são consultadas em serviços
              técnicos de mapas e clima (Google Maps/Solar/3D Tiles e séries do INMET), e os
              registros de análises/códigos são mantidos em infraestrutura segura (Cloudflare e
              Supabase). As letras do site são carregadas do Google Fonts: ao abrir uma página, seu
              navegador informa seu endereço IP ao Google. Nunca vendemos ou cedemos dados para listas de terceiros.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-display text-xl font-semibold text-[#18221F]">
              4. Cookies e Armazenamento Local
            </h2>
            <p>
              Não usamos cookies de publicidade. O site guarda apenas no seu próprio navegador: o
              código de acesso do estudo, as preferências de White-Label, as alterações que você faz
              na maquete, o município escolhido nos alertas e o nome e o e-mail que você informou
              para baixar a ficha climática, para não precisar digitar de novo. A contagem de
              visitas é feita pelo Cloudflare Web Analytics, que não usa cookies. Você pode apagar tudo isso a qualquer momento nas configurações do seu
              navegador; o botão <em>Sair</em> apaga o código de acesso.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-display text-xl font-semibold text-[#18221F]">
              5. Direitos do Titular (Art. 18 da LGPD)
            </h2>
            <p>
              Você pode solicitar, a qualquer momento e sem custo: confirmação de existência de
              tratamento, acesso aos registros vinculados ao seu código ou projeto, correção de
              informações incompletas e eliminação de dados armazenados, enviando mensagem para{" "}
              <strong>{CONTACT_EMAIL}</strong>.
            </p>
          </section>

          <section className="space-y-2 border-t border-[#EEF2EF] pt-5">
            <h2 className="text-display text-xl font-semibold text-[#18221F]">
              6. Termos de Uso Técnico dos Diagnósticos e Relatórios
            </h2>
            <p>
              Os estudos gerados pelo Vector-X utilizam bases públicas e oficiais (ABNT NBR
              15220-3:2024 / LabEEE-UFSC, Normais Climatológicas INMET 1991–2020, grade
              pluviométrica BR-DWGD 1991–2020, séries de estações automáticas INMET 2021–2025,
              modelos digitais de superfície DSM e equações normativas ISO 13788 e NBR 15527) como
              ferramenta de apoio à decisão em fase preliminar de compra, reforma ou anteprojeto.
            </p>
            <p>
              Resultados de insolação, sombreamento, risco higrotérmico e estimativas financeiras de
              energia e água dependem da data do relevo DSM disponível e de premissas de referência,
              devendo ser validados em vistoria local e compatibilizados pelo responsável técnico
              (arquiteto ou engenheiro habilitado) na etapa de projeto executivo. A aderência a
              certificações (LEED, WELL, EDGE, AQUA-HQE, Selo Casa Azul) é orientativa e não
              substitui auditoria formal junto aos organismos certificadores.
            </p>
          </section>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-xl border border-[#DCE4DF] bg-white px-4 py-2.5 text-xs font-semibold text-[#18221F] hover:border-[#255841] hover:text-[#255841] transition"
          >
            <ArrowLeft className="size-3.5" />
            Voltar ao início
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href={CONTACT_EMAIL_URL}
              className="inline-flex items-center gap-2 rounded-xl border border-[#DCE4DF] bg-white px-4 py-2.5 text-xs font-semibold text-[#18221F] hover:border-[#255841]"
            >
              <Mail className="size-3.5 text-[#255841]" />
              {CONTACT_EMAIL}
            </a>
            <a
              href={CONTACT_WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-[#177F41] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#136936]"
            >
              <WhatsAppIcon className="size-3.5" />
              Falar no WhatsApp
            </a>
          </div>
        </div>
      </article>
    </InstitutionalLayout>
  );
}
