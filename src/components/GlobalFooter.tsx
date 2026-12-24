import { Link } from "@tanstack/react-router";
import { Mail } from "lucide-react";
import { EcomindsLogo } from "@/components/EcomindsLogo";
import {
  CONTACT_EMAIL,
  CONTACT_EMAIL_URL,
  CONTACT_WHATSAPP_DISPLAY,
  CONTACT_WHATSAPP_URL,
  WhatsAppIcon,
} from "@/components/FloatingContact";

export function GlobalFooter() {
  return (
    <footer className="border-t border-line bg-surface/90 text-ink print:hidden">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-start gap-3">
            <EcomindsLogo size={28} />
            <div>
              <p className="text-sm font-semibold leading-none text-ink">
                Vector-X <span className="font-normal text-ink-soft">by EcomindsX</span>
              </p>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-ink-soft">
                Zoneamento bioclimático (ABNT NBR 15220-3:2024), climogramas reais do INMET e
                inteligência solar para arquitetura e construção sustentável.
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <a
              href={CONTACT_WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl border border-[#25D366]/35 bg-[#EBFBF1] px-3.5 py-2 text-xs font-semibold text-[#156936] transition-colors hover:bg-[#DCF6E6]"
            >
              <WhatsAppIcon className="size-4 shrink-0 text-[#1FA855]" />
              <span>WhatsApp: {CONTACT_WHATSAPP_DISPLAY}</span>
            </a>

            <a
              href={CONTACT_EMAIL_URL}
              className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-3.5 py-2 text-xs font-semibold text-ink transition-colors hover:border-[#3A7D5E] hover:text-[#255841]"
            >
              <Mail className="size-4 shrink-0 text-[#255841]" aria-hidden="true" />
              <span>{CONTACT_EMAIL}</span>
            </a>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-3 border-t border-line/70 pt-5 text-[11px] text-ink-soft sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} EcomindsX · Todos os direitos reservados.</p>
          <nav aria-label="Links do rodapé" className="flex flex-wrap items-center gap-4">
            <Link to="/clima" className="hover:text-[#255841] transition-colors">
              Clima BR (Zoneamento)
            </Link>
            <Link to="/guias" className="hover:text-[#255841] transition-colors">
              Guias Técnicos
            </Link>
            <Link to="/educativo" className="hover:text-[#255841] transition-colors">
              Educativo
            </Link>
            <Link to="/comparador-materiais" className="hover:text-[#255841] transition-colors">
              Comparador de Materiais
            </Link>
            <Link to="/referencias" className="hover:text-[#255841] transition-colors">
              Certificações
            </Link>
            <Link to="/sobre" className="hover:text-[#255841] transition-colors">
              Sobre
            </Link>
            <Link to="/privacidade" className="hover:text-[#255841] transition-colors">
              Privacidade e Termos de Uso
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
