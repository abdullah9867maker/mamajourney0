@echo off
rem Double-click to refresh the Overview pictures. Needs Node.js 22 or newer (nodejs.org).
cd /d "%~dp0.."
node tools\make-thumbnails.js
pause
