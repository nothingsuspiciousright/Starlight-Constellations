@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 22 or newer first. & pause & exit /b 1)
for %%N in (300 1000 3000 10000) do (
 node scripts/fixture.mjs %%N
 if errorlevel 1 (pause & exit /b 1)
)
echo Test chats are in fixtures.
pause
