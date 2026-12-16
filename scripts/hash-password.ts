/**
 * Prints a value for BRIEF_OWNER_PASSWORD_HASH.
 * Usage: npm run hash-password            → asks for the passphrase without echoing it (preferred: stays out of shell history)
 *        npm run hash-password -- '<pw>'  → non-interactive
 */
import readline from "node:readline";
import { hashPassword } from "../src/lib/auth/password";

async function askTwice(): Promise<[string, string]> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  let prompt = "";
  (rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (s: string) => {
    if (s.includes(prompt)) process.stdout.write(prompt); // hide typed characters
  };
  const q = (p: string) =>
    new Promise<string>((resolve) => {
      prompt = p;
      rl.question(p, (a) => {
        process.stdout.write("\n");
        resolve(a);
      });
    });
  const first = await q("Passphrase (min. 12 characters): ");
  const second = await q("Repeat passphrase: ");
  rl.close();
  return [first, second];
}

const [pw, again] = process.argv[2] ? [process.argv[2], process.argv[2]] : await askTwice();
if (!pw || pw.length < 12) {
  console.error("Provide a password of at least 12 characters.");
  process.exit(1);
}
if (again !== pw) {
  console.error("Passphrases do not match.");
  process.exit(1);
}
console.log(hashPassword(pw));
