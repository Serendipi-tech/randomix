type EmailChangedEmailContent = {
  subject: string;
  html: (newEmail: string) => string;
};

// L'indirizzo nuovo arriva dall'utente (requestEmailChange): va escapato prima di finire nell'HTML,
// non è garantito che sia testo sicuro.
function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

// Aggiungere qui le nuove lingue quando disponibili (es. 'it', 'es')
const TEMPLATES: Record<string, EmailChangedEmailContent> = {
  en: {
    subject: 'RandoMIX — Your account email was changed',
    html: (newEmail) => `
      <div style="font-family: sans-serif; max-width: 420px; margin: 0 auto; padding: 24px;">
        <h2 style="margin-bottom: 8px;">Your account email was changed</h2>
        <p style="color: #555;">
          The email address on your RandoMIX account was changed to <strong>${escapeHtml(newEmail)}</strong>.
        </p>
        <p style="color: #888; font-size: 14px;">
          If this wasn't you, this address will stop receiving account notifications — contact
          support right away.
        </p>
      </div>
    `,
  },
};

export function getEmailChangedEmailContent(language: string | null): EmailChangedEmailContent {
  return TEMPLATES[language ?? 'en'] ?? TEMPLATES.en;
}
