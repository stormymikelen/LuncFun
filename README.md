# Lunc Fun Smiley Run — jeu Telegram

Le jeu se lance dans Telegram avec `/play`. Le classement est celui de Telegram : chaque membre apparaît avec son nom Telegram, sans compte à créer.

## Contenu

- `server.js` : serveur du bot. Il affiche le jeu, répond à `/play` et enregistre les scores. Aucune dépendance, Node 18 ou plus.
- `index.html` : le jeu (version anglaise).
- `cover-640x360.png` : l'image demandée par BotFather.
- `package.json`

## 1. Créer le jeu chez BotFather

1. Ouvre @BotFather et envoie `/newgame`.
2. Choisis **Cosmos-Bot** (ou un autre bot réservé au jeu, voir la remarque plus bas).
3. Titre : `Lunc Fun Smiley Run`
4. Description : `Run, jump, grab LUNC and stomp the bears on the way to the Moon!`
5. Photo : envoie `cover-640x360.png`.
6. GIF : réponds `/empty`.
7. Nom court : `luncfun`. Garde-le, c'est `GAME_SHORT_NAME`.
8. (Optionnel) `/setinline` sur le bot permet de partager le jeu dans n'importe quel chat en tapant `@TonBot`.

## 2. Mettre le serveur en ligne

Il faut un hébergement Node accessible en **https**, par exemple Render, Railway, Fly.io ou ton propre VPS.

Exemple avec Render :

1. Mets ce dossier sur un dépôt GitHub (privé, c'est très bien).
2. Sur Render : New → Web Service → choisis le dépôt.
3. Build command : laisse vide. Start command : `node server.js`.
4. Variables d'environnement :
   - `BOT_TOKEN` : le token du bot (ne le mets jamais dans le code ni sur GitHub).
   - `GAME_SHORT_NAME` : `luncfun`
   - `PUBLIC_URL` : l'adresse donnée par Render, par ex. `https://luncfun.onrender.com`
   - `MODE` : `webhook` sur Render (l'offre gratuite se met en veille, le webhook la réveille). `polling` sur un VPS toujours allumé.
5. Déploie, puis ouvre `PUBLIC_URL/health` : la page doit afficher `ok`.

## 3. Jouer

Dans le groupe Funntoken, tape `/play`. Le bot poste la carte du jeu avec un bouton **Play**. À la fin de chaque partie, le meilleur score de chaque joueur est enregistré. Le classement apparaît sous le message du jeu dans Telegram, et en bas du jeu.

## ⚠️ Si Cosmos-Bot tourne déjà ailleurs

Un bot Telegram ne peut avoir qu'un seul programme qui lit ses messages, en polling ou en webhook. Si Cosmos-Bot est déjà en marche, ce serveur entrera en conflit avec lui (erreur 409 ou webhook remplacé). Deux solutions :

- **La plus simple** : créer un bot dédié au jeu (`/newbot`, par ex. `@LuncFunGameBot`) et l'ajouter au groupe.
- **Tout garder dans Cosmos-Bot** : recopier dans le code existant de Cosmos-Bot les trois réactions de `onUpdate` (`/play` → `sendGame`, bouton du jeu → `answerCallbackQuery` avec l'URL signée, requête inline). Laisser ce serveur s'occuper seulement du jeu et des scores, avec `MODE=none`. Dans ce cas, il faut aussi recopier la fonction `gameUrl` et la même clé de signature.

## Sécurité

- Les liens de jeu sont signés et valables 6 heures : un joueur ne peut envoyer un score que pour lui-même.
- Le jeu tourne dans le navigateur, donc un tricheur doué pourrait envoyer un faux score. Le serveur bloque les valeurs impossibles et limite les envois (1 toutes les 5 s). Pour un classement « pour le fun », ça suffit. N'associe pas de vraies récompenses en LUNC à ce classement sans contrôle supplémentaire.

## Legal and privacy

The game shows a "Legal & privacy" screen (link on the title screen):

- at every launch, players must confirm they are 18+ (or the age of majority where they live) and accept the terms before playing;
- free fan game for adults, with no purchases, no ads and no payments;
- in-game "LUNC", items, skins and Dex entries are fictional points with no value; they cannot be transferred or exchanged and are not crypto-assets;
- no reward, airdrop or prize is promised; there is no stake, so it is not a gambling game; the leaderboard has no contests and no prizes;
- no financial advice and no offer of crypto-assets; not affiliated with Terraform Labs, Telegram or any exchange;
- data: no account, no trackers, no analytics cookies and no Google Fonts; progress stays in the player's browser; the story score is sent to Telegram for its native leaderboard; the server has no database (it only keeps the time of the last score in memory for 5 seconds to block spam).
- publisher (admins of the Funntoken Telegram group) and hosts (GitHub Pages, Render) are named; the terms show their last update date;
- title font: Archivo Black (SIL Open Font License 1.1), see `FONT-LICENSE-OFL.txt`.

### Admin checklist to stay compliant

- Keep the leaderboard just for fun: no prizes, giveaways or airdrops linked to scores. A prize contest needs proper free-entry rules, and crypto prizes can bring crypto-asset rules into play.
- In the group and in bot messages, never say "play to earn", "earn LUNC" or "buy LUNC to play". Keep the game separate from any promotion of crypto.
- Add the game link (https://stormymikelen.github.io/LuncFun/) to the bot description with BotFather (`/setdescription`), with a line such as "Terms and privacy: open the game and tap Legal & privacy".
- Do not add official logos of Terra Classic, Terraform Labs or any exchange to the game; use only the LUNC name and your own Lunc Fun logo.
- If you change how data is handled, update the Legal & privacy screen and its "Last updated" date.


## 🏁 Smiley Race (multijoueur en ligne)

- Dans le groupe, tape **/smileyrace** (ou /srace) : le bot poste un salon avec un code et un bouton « Join the race », valable **1 heure** (le message passe en « closed » au bout d'une heure).
- Jusqu'à 8 joueurs sur le même niveau, en direct ; le premier arrivé héberge le salon, si l'hôte part un autre joueur reprend.
- Connexion directe entre joueurs (WebRTC via PeerJS). Le bot ne stocke rien : il génère juste un code au hasard.
- Si c'est **Cosmos-Bot** qui lit les commandes (serveur en `MODE=none`), recopier la fonction `openRace` de `server.js` dans Cosmos-Bot (lien : `https://stormymikelen.github.io/LuncFun/?room=CODE-EXPIRATION_BASE36`).
