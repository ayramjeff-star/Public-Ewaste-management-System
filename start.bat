@echo off
setlocal

where node >nul 2>&1
if errorlevel 1 (
    echo Error: Node.js executable not found on PATH.
    echo Please install Node.js and add it to your system PATH.
    echo Download Node.js from: https://nodejs.org/
    exit /b 1
)

echo Starting local Node.js development server...
echo Access the site at: http://localhost:8000
node server.js
