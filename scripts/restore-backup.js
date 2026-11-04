'use strict';
// Restaure une sauvegarde chiffrée de la base : node scripts/restore-backup.js data-AAAA-MM-JJ.db.enc restauree.db
// Utilise FILES_KEY (ou JWT_SECRET) depuis l'environnement, exactement comme le serveur qui l'a produite.
const fs = require('fs');
const { createVault } = require('../vault');
const [src, dst] = process.argv.slice(2);
if (!src || !dst) { console.error('Usage : node scripts/restore-backup.js <sauvegarde.db.enc> <cible.db>'); process.exit(1); }
if (fs.existsSync(dst)) { console.error('La cible existe déjà : choisissez un autre nom (aucune base n\'est écrasée).'); process.exit(1); }
fs.writeFileSync(dst, createVault(process.env).open(fs.readFileSync(src)), { mode: 0o600 });
console.log('Base restaurée dans', dst);
