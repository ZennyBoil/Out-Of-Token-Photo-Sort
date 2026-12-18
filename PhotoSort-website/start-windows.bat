@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo Starting PhotoSort at http://localhost:8080 ...
python serve.py 8080 || py serve.py 8080
pause
