@echo off
setlocal
cd /d "%~dp0"
title DevDB - Servidor local
where node >nul 2>nul
if errorlevel 1 goto no_node
node -e "if(Number(process.versions.node.split('.')[0])<22)process.exit(1)"
if errorlevel 1 goto no_node
node -e "fetch('http://127.0.0.1:3000/api/devdb/auth/me',{signal:AbortSignal.timeout(1500)}).then(r=>r.json()).then(d=>process.exit(Object.hasOwn(d,'user')?0:1)).catch(()=>process.exit(1))"
if not errorlevel 1 goto open_existing
if not exist node_modules\next\package.json (
 echo Instalando dependencias. La primera vez puede tardar unos minutos...
 call npm ci
 if errorlevel 1 goto failed
)
if not exist .env.local copy /y .env.example .env.local >nul
call npm run db:setup
if errorlevel 1 goto failed
call npm run build
if errorlevel 1 goto failed
start "" "http://127.0.0.1:3000"
echo Si el navegador muestra un error inicial, actualiza la pagina cuando aparezca Ready.
echo Manten esta ventana abierta mientras utilizas DevDB. Ctrl+C para detener.
call npm start
exit /b
:open_existing
start "" "http://127.0.0.1:3000"
exit /b
:no_node
echo Instala Node.js 22 o superior y vuelve a abrir este archivo.
pause
exit /b 1
:failed
echo No se pudo iniciar DevDB. Revisa el mensaje anterior.
pause
exit /b 1
