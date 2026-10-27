-- Base « école » pour le TP SQL. Importer avec :  sqlite3 ecole.db < tp-sql-ecole.sql
CREATE TABLE classes (id INTEGER PRIMARY KEY, nom TEXT, niveau TEXT);
CREATE TABLE eleves (id INTEGER PRIMARY KEY, nom TEXT, classe_id INTEGER, note REAL);
INSERT INTO classes (id,nom,niveau) VALUES (1,'Informatique L1','L1'),(2,'Informatique L2','L2'),(3,'Réseaux M1','M1');
INSERT INTO eleves (nom,classe_id,note) VALUES
 ('Kouassi Aya',1,12.0),('Bamba Ali',1,14.0),('Ouattara Mariam',1,10.0),('Koné Paul',1,8.0),
 ('Traoré Awa',2,15.0),('Yao Jean',2,13.0),('Diabaté Fatou',2,10.0),
 ('N''Guessan Koffi',3,16.0),('Kouamé Eric',3,14.0),('Sangaré Lina',3,9.0);
