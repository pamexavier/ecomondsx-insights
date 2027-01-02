import { Mail } from "lucide-react";

export const CONTACT_WHATSAPP_NUMBER = "5551980153991";
export const CONTACT_WHATSAPP_DISPLAY = "(51) 98015-3991";
export const CONTACT_EMAIL = "pamella@ecomindsx.com.br";
export const CONTACT_WHATSAPP_URL =
  "https://wa.me/5551980153991?text=Ol%C3%A1!%20Vim%20pelo%20site%20Vector-X%20(EcomindsX)%20e%20gostaria%20de%20conversar.";
export function buildWhatsAppUrl(mensagem: string): string {
  return `https://wa.me/${CONTACT_WHATSAPP_NUMBER}?text=${encodeURIComponent(mensagem)}`;
}
export const CONTACT_EMAIL_URL =
  "mailto:pamella@ecomindsx.com.br?subject=Contato%20via%20Vector-X%20EcomindsX";

export function WhatsAppIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M20.52 3.48A11.82 11.82 0 0 0 12.06 0C5.49 0 .14 5.35.14 11.92c0 2.1.55 4.15 1.59 5.96L0 24l6.29-1.65a11.88 11.88 0 0 0 5.77 1.47h.01c6.57 0 11.92-5.35 11.92-11.92 0-3.18-1.24-6.17-3.47-8.42ZM12.07 21.8h-.01a9.86 9.86 0 0 1-5.03-1.38l-.36-.21-3.73.98 1-3.64-.24-.37a9.86 9.86 0 0 1-1.52-5.26c0-5.46 4.44-9.9 9.9-9.9 2.64 0 5.13 1.03 7 2.9a9.83 9.83 0 0 1 2.9 7c0 5.46-4.45 9.88-9.91 9.88Zm5.43-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.08-.8.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35Z" />
    </svg>
  );
}

export function FloatingContact() {
  return (
    <aside
      className="fixed right-4 bottom-4 z-50 flex flex-col items-end gap-2 sm:right-5 sm:bottom-5 print:hidden [body[data-ocultar-contato]_&]:hidden [body:has([role=dialog][aria-modal=true],[role=dialog][data-state=open])_&]:hidden"
      aria-label="Canais de contato rápido"
    >
      <a
        href={CONTACT_EMAIL_URL}
        title={`Enviar e-mail para ${CONTACT_EMAIL}`}
        aria-label={`Enviar e-mail para ${CONTACT_EMAIL}`}
        className="group hidden items-center gap-2 rounded-full border border-[#DCE4DF] bg-white/95 px-3.5 py-2 text-[#255841] shadow-md backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:border-[#3A7D5E] hover:shadow-lg sm:inline-flex"
      >
        <Mail className="size-4 shrink-0 text-[#255841]" aria-hidden="true" />
        <span className="text-xs font-semibold">E-mail</span>
      </a>

      <a
        href={CONTACT_WHATSAPP_URL}
        target="_blank"
        rel="noopener noreferrer"
        title={`Conversar no WhatsApp ${CONTACT_WHATSAPP_DISPLAY}`}
        aria-label={`Conversar no WhatsApp ${CONTACT_WHATSAPP_DISPLAY}`}
        className="group inline-flex items-center gap-2 rounded-full bg-[#177F41] p-3 text-white shadow-lg ring-1 ring-[#1B9E4B]/30 transition-all hover:-translate-y-0.5 hover:bg-[#136936] hover:shadow-xl sm:px-4 sm:py-2.5"
      >
        <WhatsAppIcon className="size-5 shrink-0" />
        <span className="hidden text-xs font-bold tracking-tight sm:inline">
          Fale no WhatsApp
        </span>
      </a>
    </aside>
  );
}
