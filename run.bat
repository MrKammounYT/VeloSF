@echo off
setlocal EnableDelayedExpansion
rem ------------------------------------------------------------
rem  VeloSf - lancement en un clic (Windows)
rem  Installe les dependances si besoin, cree la base de
rem  demonstration si elle n'existe pas, puis lance l'API et
rem  l'interface. Ctrl+C pour arreter.
rem ------------------------------------------------------------

cd /d "%~dp0"

rem --- 1. Node.js present ? ---
where node >nul 2>nul
if errorlevel 1 (
  echo [ERREUR] Node.js est introuvable. Installez Node.js 22 ou plus recent : https://nodejs.org
  goto :fin_erreur
)
for /f "delims=" %%v in ('node -v') do set NODE_VERSION=%%v
echo Node.js %NODE_VERSION% detecte.

rem --- 2. Dependances ---
if not exist "node_modules\" (
  echo.
  echo Installation des dependances ^(premiere execution^)...
  call npm install
  if errorlevel 1 (
    echo [ERREUR] npm install a echoue.
    goto :fin_erreur
  )
)

rem --- 3. Module SQLite natif utilisable avec cette version de Node ? ---
pushd server
node -e "new (require('better-sqlite3'))(':memory:').close()" >nul 2>nul
set SQLITE_OK=%errorlevel%
popd
if not "%SQLITE_OK%"=="0" (
  echo.
  echo better-sqlite3 ne se charge pas avec Node %NODE_VERSION%, recompilation...
  call npm install-scripts approve better-sqlite3 esbuild >nul 2>nul
  call npm rebuild better-sqlite3 esbuild
  pushd server
  node -e "new (require('better-sqlite3'))(':memory:').close()"
  set SQLITE_OK=!errorlevel!
  popd
)
if not "%SQLITE_OK%"=="0" (
  echo.
  echo [ERREUR] better-sqlite3 ne fonctionne toujours pas.
  echo  - Installez "Visual Studio Build Tools" ^(charge "Developpement Desktop en C++"^) et Python,
  echo    puis relancez run.bat ;
  echo  - ou utilisez Node.js 24 LTS, supprimez node_modules et relancez run.bat.
  goto :fin_erreur
)

rem --- 4. Base de demonstration ---
if not exist "database\velosf.db" (
  echo.
  echo Creation de la base de demonstration...
  call npm run seed
  if errorlevel 1 (
    echo [ERREUR] npm run seed a echoue.
    goto :fin_erreur
  )
)

rem --- 5. Lancement ---
echo.
echo ============================================================
echo  API        : http://localhost:3001
echo  Interface  : http://localhost:5173  ^(ouverture automatique^)
echo  Comptes    : responsable / tech1 / carte 000123 - code 1234
echo  Ctrl+C pour arreter.
echo ============================================================
echo.
start "" /b cmd /c "timeout /t 6 /nobreak >nul & start "" http://localhost:5173"
call npm run dev
goto :eof

:fin_erreur
echo.
pause
exit /b 1
