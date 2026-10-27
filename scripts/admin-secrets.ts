// Génère les deux secrets du Backoffice, à copier dans le `.env.production` du serveur :
// le hash du mot de passe (le mot de passe lui-même n'est écrit nulle part) et le secret de session.
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { hashPassword } from "../src/admin/password.ts";

const minLength = 12;

// La réponse tapée n'est pas affichée : la sortie de l'interface est muette.
const silent = new Writable({ write: (_chunk, _encoding, done) => done() });
const prompt = createInterface({
  input: process.stdin,
  output: silent,
  terminal: true,
});
const lines = prompt[Symbol.asyncIterator]();

async function askHidden(question: string): Promise<string> {
  process.stdout.write(question);
  const { value = "" } = await lines.next();
  process.stdout.write("\n");
  return value;
}

const password = await askHidden("Mot de passe du Backoffice : ");
const confirmation = await askHidden("Encore une fois : ");
prompt.close();
if (password.length < minLength) {
  console.error(`Le mot de passe doit faire au moins ${minLength} caractères.`);
  process.exit(1);
}
if (confirmation !== password) {
  console.error("Les deux saisies diffèrent.");
  process.exit(1);
}

console.log("\nÀ ajouter au .env.production du serveur :\n");
console.log(`ADMIN_PASSWORD_HASH=${await hashPassword(password)}`);
console.log(`SESSION_SECRET=${randomBytes(32).toString("base64url")}`);
