// Captures d'écran de VéloSf pour le rapport, via Chrome headless (protocole DevTools).
// Usage : node captures.mjs <dossier-figures> <dossier-maquettes-html>
import { writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [, , FIG, MAQ] = process.argv;
const BASE = 'http://localhost:3001';
mkdirSync(join(FIG, 'ecrans'), { recursive: true });
mkdirSync(join(FIG, 'maquettes'), { recursive: true });

const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const version = await (await fetch('http://127.0.0.1:9333/json/version')).json();
const ws = new WebSocket(version.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const attente = new Map();
const evenements = [];
ws.addEventListener('message', (m) => {
  const d = JSON.parse(m.data);
  if (d.id && attente.has(d.id)) { const { ok, ko } = attente.get(d.id); attente.delete(d.id); d.error ? ko(new Error(JSON.stringify(d.error))) : ok(d.result); }
  else if (d.method) evenements.push(d);
});
const envoyer = (method, params = {}, sessionId) => new Promise((ok, ko) => {
  const n = ++id; attente.set(n, { ok, ko });
  ws.send(JSON.stringify({ id: n, method, params, sessionId }));
});

const { targetId } = await envoyer('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await envoyer('Target.attachToTarget', { targetId, flatten: true });
const cmd = (m, p) => envoyer(m, p, sessionId);
await cmd('Page.enable'); await cmd('Runtime.enable');

let largeur = 1440, hauteur = 900, mobile = false;
async function format(w, h, mob = false) {
  largeur = w; hauteur = h; mobile = mob;
  await cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: mob ? 2 : 1, mobile: mob });
}
async function js(expr) {
  const r = await cmd('Runtime.evaluate', { expression: `(async () => { ${expr} })()`, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
  return r.result.value;
}
async function aller(url, delai = 1200) {
  await cmd('Page.navigate', { url: url.startsWith('http') || url.startsWith('file') ? url : BASE + url });
  await pause(delai);
  await js(`await document.fonts.ready; return true;`);
}
async function capture(nom, { pleinePage = false, dossier = 'ecrans' } = {}) {
  await pause(300);
  let clip;
  if (pleinePage) {
    const h = await js(`return Math.min(document.documentElement.scrollHeight, 2600);`);
    clip = { x: 0, y: 0, width: largeur, height: Math.max(h, hauteur), scale: 1 };
  }
  const r = await cmd('Page.captureScreenshot', { format: 'png', captureBeyondViewport: pleinePage, ...(clip ? { clip } : {}) });
  writeFileSync(join(FIG, dossier, nom + '.png'), Buffer.from(r.data, 'base64'));
  console.log('ok', dossier + '/' + nom);
}
const connexion = (profil, identifiant) => js(`
  const r = await fetch('/api/auth/connexion', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ profil: '${profil}', identifiant: '${identifiant}', code: '1234' }) });
  return r.status;`);
const deconnexion = () => js(`await fetch('/api/auth/deconnexion', { method: 'POST' }); return true;`);
// Clique sur le premier bouton ou lien dont le texte contient `texte`
const cliquer = (texte, n = 0) => js(`
  const el = [...document.querySelectorAll('button, a')].filter((e) => e.textContent.trim().includes(${JSON.stringify(texte)}))[${n}];
  if (!el) throw new Error('introuvable : ' + ${JSON.stringify(texte)});
  el.click(); await new Promise((r) => setTimeout(r, 700)); return true;`);
// Saisit une valeur dans un champ contrôlé par React (setter natif + événement input/change)
const saisir = (selecteur, valeur) => js(`
  const el = document.querySelector(${JSON.stringify(selecteur)});
  if (!el) throw new Error('champ introuvable : ' + ${JSON.stringify(selecteur)});
  const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(valeur)});
  el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
  await new Promise((r) => setTimeout(r, 300)); return true;`);

// ---------- Maquettes HTML
await format(1440, 900);
for (const f of readdirSync(MAQ).filter((f) => f.endsWith('.html')).sort()) {
  await aller(pathToFileURL(join(MAQ, f)).href, 600);
  await capture(f.replace('.html', ''), { dossier: 'maquettes' });
}

// ---------- Connexion
await aller('/connexion');
await capture('01-connexion');

// ---------- Responsable
await connexion('responsable', 'responsable');
await aller('/stations'); await capture('02-stations');
await aller('/stations/1'); await capture('03-station-detail');
await aller('/stations/nouvelle'); await capture('04-station-formulaire');
await aller('/fournisseurs'); await capture('05-fournisseurs');
await cliquer('Ajouter un fournisseur'); await capture('06-fournisseur-ajout');
await aller('/achat');
await saisir('input[placeholder="Ex. : VS-0301"]', 'VS-0301');
await saisir('input[placeholder="Ex. : Bleu"]', 'Rouge');
await js(`
  const s = [...document.querySelectorAll('select')][1];
  Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, 'VTT');
  s.dispatchEvent(new Event('change', { bubbles: true })); await new Promise((r) => setTimeout(r, 300)); return true;`);
await capture('07-achat-velo');
await aller('/reclamations'); await capture('08-reclamations');
await aller('/planification'); await capture('09-planification', { pleinePage: true });
await cliquer('Planifier'); await capture('10-planification-dialogue');
await aller('/equilibre'); await capture('11-equilibre');
await aller('/mouvements'); await capture('12-mouvements');
await aller('/itineraires'); await capture('13-itineraire', { pleinePage: true });
await aller('/ordres'); await capture('14-ordres');
await cliquer('Donner un ordre'); await capture('15-ordre-dialogue');
await deconnexion();

// ---------- Technicien
await aller('/connexion');
await connexion('technicien', 'tech1');
await aller('/controle'); await capture('16-controle');
await aller('/reclamation'); await capture('17-reclamations-technicien');
await cliquer('Nouvelle réclamation'); await capture('18-reclamation-dialogue');
await aller('/mission'); await capture('19-mission', { pleinePage: true });
await aller('/fin-mission'); await capture('20-fin-mission');
await deconnexion();

// ---------- Abonné (carte 000124, sans location en cours)
await aller('/connexion');
await connexion('abonne', '000124');
await aller('/abonne/velos'); await capture('21-abonne-velos');
await cliquer('Choisir ce vélo'); await pause(800); await capture('22-abonne-confirmation');
await aller('/abonne/defectueux'); await capture('23-abonne-defectueux');
await aller('/abonne/restitution');
await cliquer('Choisir', 1); await capture('24-abonne-restitution');
await cliquer('Valider la restitution'); await pause(600); await capture('25-abonne-restitue');
await deconnexion();

// ---------- Utilisateur occasionnel (sans compte)
await aller('/occasionnel/location', 1500);
await saisir('.f input[type="text"]', 'Trabelsi');
await js(`
  const champs = [...document.querySelectorAll('input[type="text"]')];
  const set = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  set(champs[1], 'Sami'); set(champs[2], '09876543'); set(champs[3], '2 h');
  await new Promise((r) => setTimeout(r, 300)); return true;`);
await capture('26-occ-informations');
await cliquer('Continuer vers le paiement'); await pause(800); await capture('27-occ-paiement');
await cliquer('Valider le paiement'); await pause(800); await capture('28-occ-carte');
await cliquer('Choisir un vélo'); await pause(800); await capture('29-occ-velo');
await cliquer('Choisir ce vélo'); await pause(900); await capture('30-occ-bon-trajet');
await cliquer('Rendre le vélo'); await pause(900); await capture('31-occ-retour-carte');
await cliquer('Continuer'); await pause(800); await capture('32-occ-retour-station');
await cliquer('Continuer'); await pause(500); await capture('33-occ-retour-remboursement');
await cliquer('Rendre le vélo et la carte'); await pause(800); await capture('34-occ-retour-termine');

// ---------- Téléphone (390 × 844)
await format(390, 844, true);
await aller('/connexion'); await capture('35-mobile-connexion');
await connexion('responsable', 'responsable');
await aller('/stations'); await capture('36-mobile-stations');
await js(`document.querySelector('.tb-menu').click(); await new Promise((r) => setTimeout(r, 500)); return true;`);
await capture('37-mobile-menu');
await deconnexion();
await connexion('abonne', '000123');
await aller('/abonne/location', 1500); await capture('38-mobile-abonne');
await deconnexion();

ws.close();
console.log('terminé');
process.exit(0);
