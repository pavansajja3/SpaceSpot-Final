#!/usr/bin/env bash
set -e
cd backend
npm install
cp -n .env.example .env || true
npm run create-tables
npm run seed
cd ../frontend
npm install
npm run build
cd ../backend
pm2 start src/index.js --name spacespot || pm2 restart spacespot
pm2 save
