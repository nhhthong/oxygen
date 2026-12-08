import 'reflect-metadata';
import {Logger} from '@nestjs/common';
import net from 'node:net';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {MailService} from '../src/mail/mail.service';

type CapturedMail = {from: string; to: string; data: string};

function startSmtpSink() {
  const received: CapturedMail[] = [];
  const server = net.createServer((socket) => {
    let from = '';
    let to = '';
    let inData = false;
    let data = '';
    let buffer = '';
    socket.write('220 oxygen-test-smtp ESMTP\r\n');
    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      while (true) {
        if (inData) {
          const endIdx = buffer.indexOf('\r\n.\r\n');
          if (endIdx === -1) break;
          data += buffer.slice(0, endIdx);
          buffer = buffer.slice(endIdx + 5);
          received.push({from, to, data});
          inData = false;
          socket.write('250 OK\r\n');
          continue;
        }
        const lineEnd = buffer.indexOf('\r\n');
        if (lineEnd === -1) break;
        const line = buffer.slice(0, lineEnd);
        buffer = buffer.slice(lineEnd + 2);
        const upper = line.toUpperCase();
        if (upper.startsWith('EHLO') || upper.startsWith('HELO')) socket.write('250 OK\r\n');
        else if (upper.startsWith('MAIL FROM:')) {
          from = line.slice(10).trim();
          socket.write('250 OK\r\n');
        } else if (upper.startsWith('RCPT TO:')) {
          to = line.slice(8).trim();
          socket.write('250 OK\r\n');
        } else if (upper === 'DATA') {
          inData = true;
          data = '';
          socket.write('354 End data with <CR><LF>.<CR><LF>\r\n');
        } else if (upper === 'QUIT') {
          socket.write('221 Bye\r\n');
          socket.end();
        } else {
          socket.write('250 OK\r\n');
        }
      }
    });
  });

  return new Promise<{port: number; received: CapturedMail[]; close: () => Promise<void>}>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const address = server.address();
      if (!address || typeof address === 'string') {
        reject(new Error('unexpected address'));
        return;
      }
      resolve({
        port: address.port,
        received,
        close: () => new Promise<void>((res, rej) => server.close((err) => (err ? rej(err) : res()))),
      });
    });
  });
}

describe('T-64 MailService', () => {
  const origSmtpUrl = process.env.SMTP_URL;
  const origMailFrom = process.env.MAIL_FROM;

  afterEach(() => {
    vi.restoreAllMocks();
    if (origSmtpUrl === undefined) delete process.env.SMTP_URL;
    else process.env.SMTP_URL = origSmtpUrl;
    if (origMailFrom === undefined) delete process.env.MAIL_FROM;
    else process.env.MAIL_FROM = origMailFrom;
  });

  it('logs cleanly to console when SMTP_URL is unset', async () => {
    delete process.env.SMTP_URL;
    const logSpy = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    const mail = new MailService();

    await mail.send({
      to: 'alice@oxygen.dev',
      subject: 'Reset your Oxygen password',
      text: 'Reset link: http://localhost:3000/reset-password?token=abc',
    });

    expect(logSpy).toHaveBeenCalledTimes(1);
    const logged = String(logSpy.mock.calls[0]?.[0]);
    expect(logged).toContain('alice@oxygen.dev');
    expect(logged).toContain('Reset your Oxygen password');
    expect(logged).toContain('token=abc');
    mail.onModuleDestroy();
  });

  it('delivers real email over SMTP_URL when configured', async () => {
    const sink = await startSmtpSink();
    try {
      process.env.SMTP_URL = `smtp://127.0.0.1:${sink.port}`;
      process.env.MAIL_FROM = 'Oxygen Test <no-reply@oxygen.test>';
      const mail = new MailService();

      await mail.send({
        to: 'bob@oxygen.dev',
        subject: 'Password reset',
        text: 'Click http://localhost:3000/reset-password?token=tok123',
        html: '<p>Click <a href="http://localhost:3000/reset-password?token=tok123">reset</a></p>',
      });
      mail.onModuleDestroy();

      expect(sink.received).toHaveLength(1);
      expect(sink.received[0]?.from).toContain('no-reply@oxygen.test');
      expect(sink.received[0]?.to).toContain('bob@oxygen.dev');
      expect(sink.received[0]?.data).toContain('Subject: Password reset');
      expect(sink.received[0]?.data).toContain('token=tok123');
    } finally {
      await sink.close();
    }
  });
});
