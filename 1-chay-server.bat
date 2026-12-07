@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Ao Ca Live - Server
if not exist node_modules (
  echo Dang cai thu vien lan dau...
  call npm install
)
start "" http://localhost:3000/admin
node server.js
pause
