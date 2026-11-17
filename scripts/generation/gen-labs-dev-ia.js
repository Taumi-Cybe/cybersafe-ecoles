'use strict';
// Données téléchargeables des TP Développement et IA & Data, dans public/labs/.
// Valeurs fixes et vérifiables (les réponses des TP en dérivent). Tout est fictif.
const fs = require('fs'), path = require('path');
const OUT = path.join(__dirname, '..', '..', 'public', 'labs');
fs.mkdirSync(OUT, { recursive: true });
const W = (f, s) => fs.writeFileSync(path.join(OUT, f), s.endsWith('\n') ? s : s + '\n');

/* ── IA & Data · Analyse de données (pandas) : notes d'une promo ── */
const pandasRows = [
  ['24INF001', 'L1', 12.0, 0], ['24INF002', 'L1', 14.0, 1], ['24INF003', 'L1', 10.0, 0], ['24INF004', 'L1', 8.0, 3],
  ['23INF040', 'L2', 15.0, 0], ['23INF041', 'L2', 13.0, 1], ['23INF042', 'L2', 10.0, 2],
  ['22RT010', 'M1', 16.0, 0], ['22RT011', 'M1', 14.0, 0], ['22RT012', 'M1', 9.0, 4]
];
W('tp-pandas-notes.csv', 'matricule;classe;moyenne;retards\n' + pandasRows.map(r => r.join(';')).join('\n'));

/* ── IA & Data · Bases de données (SQL) : école (élèves + classes) ── */
W('tp-sql-ecole.sql', `-- Base « école » pour le TP SQL. Importer avec :  sqlite3 ecole.db < tp-sql-ecole.sql
CREATE TABLE classes (id INTEGER PRIMARY KEY, nom TEXT, niveau TEXT);
CREATE TABLE eleves (id INTEGER PRIMARY KEY, nom TEXT, classe_id INTEGER, note REAL);
INSERT INTO classes (id,nom,niveau) VALUES (1,'Informatique L1','L1'),(2,'Informatique L2','L2'),(3,'Réseaux M1','M1');
INSERT INTO eleves (nom,classe_id,note) VALUES
 ('Kouassi Aya',1,12.0),('Bamba Ali',1,14.0),('Ouattara Mariam',1,10.0),('Koné Paul',1,8.0),
 ('Traoré Awa',2,15.0),('Yao Jean',2,13.0),('Diabaté Fatou',2,10.0),
 ('N''Guessan Koffi',3,16.0),('Kouamé Eric',3,14.0),('Sangaré Lina',3,9.0);
`);

/* ── IA & Data · Machine learning : jeu de données « risque d'échec » ── */
// 20 exemples, 6 ajournés (classe 1) et 14 réussis (classe 0) : classes déséquilibrées
// pour montrer que l'exactitude seule trompe (référence « tout le monde réussit » = 70 %).
const ml = [
  [4, 3, 5, 1], [5, 4, 3, 1], [3, 2, 4, 1], [5, 6, 4, 1], [4, 5, 3, 1], [6, 4, 5, 1],
  [10, 12, 11, 0], [8, 9, 10, 0], [7, 8, 9, 0], [9, 11, 10, 0], [10, 14, 13, 0], [8, 10, 9, 0],
  [9, 10, 11, 0], [10, 13, 12, 0], [8, 9, 8, 0], [9, 12, 11, 0], [7, 9, 8, 0], [10, 11, 12, 0],
  [8, 8, 9, 0], [9, 10, 10, 0]
];
W('tp-ml-eleves.csv', 'assiduite;devoir1;devoir2;ajourne\n' + ml.map(r => r.join(';')).join('\n'));

/* ── Développement · Backend : une réponse d'API à analyser ── */
W('tp-api-reponse.json', JSON.stringify({
  status: 200, route: '/api/classes/3/eleves',
  data: [
    { id: 8, nom: 'N\'Guessan Koffi', note: 16.0 },
    { id: 9, nom: 'Kouamé Eric', note: 14.0 },
    { id: 10, nom: 'Sangaré Lina', note: 9.0 }
  ], count: 3, page: 1, total_pages: 1
}, null, 2));

/* ── Lycée · IA & Data · Données : relevé de température (tableur) ── */
const temps = [['Lun', 18], ['Mar', 21], ['Mer', 24], ['Jeu', 19], ['Ven', 23], ['Sam', 26], ['Dim', 22]];
W('tp-l-temperatures.csv', 'jour;temperature\n' + temps.map(r => r.join(';')).join('\n'));

/* ── Réponses calculées (pour renseigner labs-dev-ia.js) ── */
if (require.main === module) {
  const mean = a => Math.round(a.reduce((x, y) => x + y, 0) / a.length * 10) / 10;
  const l1 = pandasRows.filter(r => r[1] === 'L1').map(r => r[2]);
  const byClass = {}; pandasRows.forEach(r => (byClass[r[1]] ||= []).push(r[2]));
  console.log('PANDAS total', pandasRows.length, '| classes', Object.keys(byClass).length, '| L1 moy', mean(l1),
    '| meilleure classe', Object.entries(byClass).map(([k, v]) => [k, mean(v)]).sort((a, b) => b[1] - a[1])[0]);
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(':memory:'); db.exec(fs.readFileSync(path.join(OUT, 'tp-sql-ecole.sql'), 'utf8'));
  console.log('SQL count', db.prepare('SELECT COUNT(*) n FROM eleves').get().n,
    '| moy générale', Math.round(db.prepare('SELECT AVG(note) m FROM eleves').get().m * 10) / 10,
    '| meilleure classe', db.prepare('SELECT c.nom, ROUND(AVG(e.note),1) m FROM eleves e JOIN classes c ON c.id=e.classe_id GROUP BY c.id ORDER BY m DESC LIMIT 1').get());
  const pos = ml.filter(r => r[3] === 1).length;
  console.log('ML total', ml.length, '| ajournés', pos, '| majorité', Math.max(pos, ml.length - pos), '| exactitude référence %', Math.round(Math.max(pos, ml.length - pos) / ml.length * 100));
  console.log('TEMP max', Math.max(...temps.map(t => t[1])), '| moy', mean(temps.map(t => t[1])), '| jours', temps.length);
}
console.log("Données TP Développement / IA & Data écrites dans public/labs/");
