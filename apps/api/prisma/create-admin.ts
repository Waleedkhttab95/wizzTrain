/**
 * Creates a platform admin (مشرف النظام):
 *
 *   ADMIN_BOOTSTRAP=true npm run admin:create -- admin@example.com "اسم المشرف"
 *
 * **This is the only way an admin account comes into existence.** There is no
 * HTTP route that creates one, not even an admin-only one, and the seed does
 * not create one either.
 *
 * The reasoning, since it is the single most load-bearing decision on this
 * feature:
 *
 *   A public "register admin" endpoint is a platform takeover waiting for the
 *   first person who finds it, however it is gated — a setup token in an env
 *   var, a "first run only" flag, a shared secret — because all of those are
 *   checks running inside the thing being protected, reachable by anyone who
 *   can reach the API. An admin-only "create admin" route is better but still
 *   turns one stolen admin session into permanent, self-replicating access.
 *
 *   This command needs a shell on the server, the database credentials, and
 *   `ADMIN_BOOTSTRAP=true` set deliberately for the invocation. Someone with
 *   all three could write the row by hand anyway — which is exactly the point.
 *   It grants no authority that the person running it did not already have, so
 *   it adds no attack surface at all, and it is the only such path.
 *
 *   The env var is not security; it is a guard against an admin appearing by
 *   accident, from a deploy script or a seed re-run that happened to call this.
 *   Creating one has to be a thing somebody meant to do.
 *
 * The password is read from a prompt, never from an argument or an env var, so
 * it stays out of shell history and process listings, and it is not echoed as
 * it is typed — readline echoes by default, so the prompt writes through a
 * stream that is muted for the duration of the answer. Nobody but the person at the keyboard learns it. The display
 * name *is* an argument, because it is not a secret — and keeping the prompt
 * to a single question is what lets the command be driven from a script when
 * someone needs to, without the password ever becoming an argument too.
 */
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';

/** Matching the API's own floor and bcrypt's 72-byte truncation point. */
const MIN_PASSWORD = 8;
const MAX_PASSWORD = 72;

async function main(): Promise<void> {
  if (process.env.ADMIN_BOOTSTRAP !== 'true') {
    throw new Error(
      'Refusing to create an admin without ADMIN_BOOTSTRAP=true.\n' +
        'An admin can read and operate every coach on the platform, so creating one\n' +
        'has to be deliberate rather than something a deploy script can do in passing.\n\n' +
        '  ADMIN_BOOTSTRAP=true npm run admin:create -- admin@example.com "Admin name"',
    );
  }

  const email = process.argv[2]?.trim().toLowerCase();
  const name = process.argv[3]?.trim();
  if (!email || !name) {
    throw new Error(
      'Usage: ADMIN_BOOTSTRAP=true npm run admin:create -- <email> "<display name>"',
    );
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error(`"${email}" does not look like an email address.`);
  }
  if (name.length < 2) throw new Error('The display name must be at least 2 characters.');

  const prisma = new PrismaClient();
  try {
    // The three account tables share one email space in practice: login
    // resolves an address against each in turn, so the same address in two of
    // them would make which role you get depend on lookup order.
    const [admin, trainer, client] = await Promise.all([
      prisma.admin.findUnique({ where: { email }, select: { id: true } }),
      prisma.trainer.findUnique({ where: { email }, select: { id: true } }),
      prisma.client.findUnique({ where: { email }, select: { id: true } }),
    ]);

    if (admin) throw new Error(`${email} is already an admin.`);
    if (trainer) throw new Error(`${email} is already a coach. Use a separate address.`);
    if (client) throw new Error(`${email} is already a trainee. Use a separate address.`);

    // Muted only while the answer is being typed: the question itself is
    // written by `question()` before `muted` flips, so the prompt still shows.
    let muted = false;
    const output = new Writable({
      write(chunk: Buffer | string, encoding, done) {
        if (!muted) process.stdout.write(chunk, encoding);
        done();
      },
    });

    const prompt = createInterface({ input: process.stdin, output, terminal: true });
    const answer = prompt.question(
      `Password for ${email} (${MIN_PASSWORD}-${MAX_PASSWORD} chars): `,
    );
    muted = true;
    // Not trimmed. `POST /auth/login` compares the password exactly as sent,
    // so trimming here would hash something other than what the admin types
    // at the sign-in form — and with no admin reset route and this command
    // refusing an address that already exists, that is a locked-out account
    // only a hand-written DELETE can recover.
    const password = await answer;
    muted = false;
    prompt.close();
    // The newline the terminal would have echoed with Return.
    process.stdout.write('\n');

    if (password.length < MIN_PASSWORD || password.length > MAX_PASSWORD) {
      throw new Error(`The password must be ${MIN_PASSWORD} to ${MAX_PASSWORD} characters.`);
    }

    const passwordHash = await bcrypt.hash(password, Number(process.env.BCRYPT_SALT_ROUNDS ?? 12));
    const created = await prisma.admin.create({
      data: { name, email, passwordHash },
      select: { id: true, email: true },
    });

    // The password is deliberately absent from this line, as it is from every
    // other line this file writes.
    console.log(`✔ Admin created: ${created.email}`);
    console.log('  Sign in at /login — the console is at /admin.');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
