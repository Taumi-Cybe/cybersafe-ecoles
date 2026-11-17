# Image légère : Node 22 (SQLite intégré, aucune compilation).
FROM node:22-slim
LABEL org.opencontainers.image.title="CyberSafe Écoles"
ENV NODE_ENV=production DB_FILE=/data/data.db PORT=3000
WORKDIR /app
COPY package.json package-lock.json ./
# --ignore-scripts : aucun script d'installation des dépendances n'est exécuté (attaque par paquet compromis).
RUN npm ci --omit=dev --ignore-scripts && npm cache clean --force
COPY . .
# Le code appartient à root et reste en lecture seule pour l'application : même en cas d'intrusion, le processus
# ne peut pas modifier le serveur. Seul /data (base, fichiers chiffrés, sauvegardes) est accessible en écriture.
RUN ["node", "-e", "const fs=require('fs'),p=require('path');fs.mkdirSync('/data',{recursive:true});fs.chownSync('/data',1000,1000);fs.chmodSync('/data',0o700);(function ro(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const f=p.join(d,e.name);if(e.isSymbolicLink())continue;if(e.isDirectory())ro(f);fs.chmodSync(f,fs.statSync(f).mode&~0o222);}fs.chmodSync(d,fs.statSync(d).mode&~0o222);})('/app')"]
USER node
VOLUME /data
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "--disable-warning=ExperimentalWarning", "server/index.js"]
