type PasswordChangedEmailContent = {
  subject: string;
  html: () => string;
};

// Aggiungere qui le nuove lingue quando disponibili (es. 'it', 'es')
const TEMPLATES: Record<string, PasswordChangedEmailContent> = {
  en: {
    subject: 'RandoMIX — Your password was changed',
    html: () => `
      <div style="font-family: sans-serif; max-width: 420px; margin: 0 auto; padding: 24px;">
        <h2 style="margin-bottom: 8px;">Your password was changed</h2>
        <p style="color: #555;">
          This is a confirmation that the password for your RandoMIX account was just changed.
        </p>
        <p style="color: #888; font-size: 14px;">
          If this wasn't you, recover your account right away using "Forgot password".
        </p>
      </div>
    `,
  },
};

export function getPasswordChangedEmailContent(language: string | null): PasswordChangedEmailContent {
  return TEMPLATES[language ?? 'en'] ?? TEMPLATES.en;
}
