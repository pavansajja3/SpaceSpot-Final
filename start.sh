#!/usr/bin/env bash
cd backend
pm2 start src/index.js --name spacespot || pm2 restart spacespot
pm2 save
