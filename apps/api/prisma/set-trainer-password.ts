/**
 * Gives a trainer who is locked out a new password:
 *
 *   npm run trainer:password -- trainer@example.com
 *
 * The platform sends no email, so there is no self-service reset for the
 * account nobody else can reset. This is it, for whoever runs the server.
 * Unlike re-running the seed it touches nothing else. The password is read
 * from the prompt, never from an argument, so it stays out of shell history.
 */
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createInterface } from 'node:readline/promises';

async function main(): Promise<void> {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email) throw new Error('Usage: npm run trainer:password -- <trainer email>');

  const prisma = new PrismaClient();
  try {
    const trainer = await prisma.trainer.findUnique({ where: { email }, select: { id: true } });
    if (!trainer) throw new Error(`No trainer with the email ${email}`);

    const prompt = createInterface({ input: process.stdin, output: process.stdout });
    const password = (await prompt.question('New password (8-72 characters): ')).trim();
    prompt.close();
    if (password.length < 8 || password.length > 72) {
      throw new Error('The password must be 8 to 72 characters.');
    }

    const passwordHash = await bcrypt.hash(password, Number(process.env.BCRYPT_SALT_ROUNDS ?? 12));
    await prisma.trainer.update({ where: { id: trainer.id }, data: { passwordHash } });
    console.log(`Password changed for ${email}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
