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

Dans @luncrotti, tape `/play`. Le bot poste la carte du jeu avec un bouton **Play**. À la fin de chaque partie, le meilleur score de chaque joueur est enregistré. Le classement apparaît sous le message du jeu dans Telegram, et en bas du jeu.

## ⚠️ Si Cosmos-Bot tourne déjà ailleurs

Un bot Telegram ne peut avoir qu'un seul programme qui lit ses messages, en polling ou en webhook. Si Cosmos-Bot est déjà en marche, ce serveur entrera en conflit avec lui (erreur 409 ou webhook remplacé). Deux solutions :

- **La plus simple** : créer un bot dédié au jeu (`/newbot`, par ex. `@LuncFunGameBot`) et l'ajouter au groupe.
- **Tout garder dans Cosmos-Bot** : recopier dans le code existant de Cosmos-Bot les trois réactions de `onUpdate` (`/play` → `sendGame`, bouton du jeu → `answerCallbackQuery` avec l'URL signée, requête inline). Laisser ce serveur s'occuper seulement du jeu et des scores, avec `MODE=none`. Dans ce cas, il faut aussi recopier la fonction `gameUrl` et la même clé de signature.

## Sécurité

- Les liens de jeu sont signés et valables 6 heures : un joueur ne peut envoyer un score que pour lui-même.
- Le jeu tourne dans le navigateur, donc un tricheur doué pourrait envoyer un faux score. Le serveur bloque les valeurs impossibles et limite les envois (1 toutes les 5 s). Pour un classement « pour le fun », ça suffit. N'associe pas de vraies récompenses en LUNC à ce classement sans contrôle supplémentaire.

## Mentions légales et données

Le jeu affiche un écran « Legal & privacy » (lien sur l'écran d'accueil) :

- jeu gratuit de fans, pour adultes (18+), sans achat, sans pub, sans paiement ;
- les « LUNC », objets, skins et entrées du Dex sont des points fictifs sans valeur, non transférables et non échangeables : ce ne sont pas des crypto-actifs ;
- aucune récompense, aucun airdrop, aucun gain promis ; pas de mise, donc pas de jeu d'argent ;
- aucun conseil financier ni offre de crypto-actifs ; pas d'affiliation avec Terraform Labs, Telegram ou une plateforme d'échange ;
- données : pas de compte, pas de traceur, pas de cookie d'analyse, pas de police Google chargée ; la progression reste dans le navigateur du joueur ; le score de l'histoire est envoyé à Telegram pour le classement natif ; le serveur n'a pas de base de données (il garde seulement 5 secondes en mémoire l'heure du dernier score, contre le spam).
