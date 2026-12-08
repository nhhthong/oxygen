import {Injectable, Logger, type OnModuleDestroy} from '@nestjs/common';
import nodemailer, {type Transporter} from 'nodemailer';

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
};

@Injectable()
export class MailService implements OnModuleDestroy {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter | null;
  private readonly from: string;

  constructor() {
    const smtpUrl = process.env.SMTP_URL?.trim();
    this.from = process.env.MAIL_FROM?.trim() || 'Oxygen <noreply@oxygen.local>';
    if (smtpUrl) {
      let parsed: URL;
      try {
        parsed = new URL(smtpUrl);
      } catch {
        throw new Error('SMTP_URL must be a valid smtp:// or smtps:// URL');
      }
      if (parsed.protocol !== 'smtp:' && parsed.protocol !== 'smtps:') {
        throw new Error('SMTP_URL must use smtp:// or smtps:// scheme');
      }
      this.transporter = nodemailer.createTransport(smtpUrl);
    } else {
      this.transporter = null;
    }
  }

  async send(message: MailMessage): Promise<void> {
    if (!this.transporter) {
      const safeTo = message.to.replace(/[\r\n]+/g, ' ');
      const safeSubject = message.subject.replace(/[\r\n]+/g, ' ');
      this.logger.log(`[console-mail] to=${safeTo} subject="${safeSubject}"\n${message.text}`);
      return;
    }
    await this.transporter.sendMail({
      from: this.from,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
  }

  onModuleDestroy(): void {
    this.transporter?.close();
  }
}
