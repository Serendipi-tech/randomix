import { GraphQLError } from 'graphql';
import { prisma } from '../../graphql/builder';

const WINDOW_MS = 15 * 60 * 1000;

/** Finestra fissa: una riga per chiave+finestra, incrementata a ogni chiamata. Oltre `limit` chiamate
 *  nella finestra corrente, rifiuta. */
export async function enforceRateLimit(key: string, limit: number): Promise<void> {
  const windowStart = new Date(Math.floor(Date.now() / WINDOW_MS) * WINDOW_MS);

  const hit = await prisma.rateLimitHit.upsert({
    where: { key_windowStart: { key, windowStart } },
    create: { key, windowStart },
    update: { count: { increment: 1 } },
  });

  if (hit.count > limit) {
    throw new GraphQLError('Too many requests. Try again later.', {
      extensions: { code: 'RATE_LIMITED' },
    });
  }
}
