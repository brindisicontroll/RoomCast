; Involucro di RoomCast-Setup.exe: non mostra nulla. Scompatta l'app in una cartella temporanea
; e apre l'installer di RoomCast (RoomCast.exe --setup), che fa tutto il resto.
; makensis -DVERSION=0.1.0 -DSOURCE=<cartella publish> -DOUTFILE=<exe> roomcast.nsi
Unicode true

!include "FileFunc.nsh"

Name "RoomCast"
OutFile "${OUTFILE}"
Icon "app.ico"
RequestExecutionLevel user
SilentInstall silent
SetCompressor /SOLID lzma
ManifestDPIAware true
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "RoomCast"
VIAddVersionKey "FileDescription" "RoomCast Setup"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" "GPL-3.0"

Section
  ; un secondo doppio clic mentre scompatta non deve aprire due installer
  System::Call 'kernel32::CreateMutexW(p 0, i 0, w "RoomCast.Setup") p .r0 ?e'
  Pop $1
  StrCmp $1 183 done
  InitPluginsDir
  SetOutPath "$PLUGINSDIR\app"
  File /r "${SOURCE}\*.*"
  StrCpy $2 ""
  ${GetParameters} $0
  StrCmp $0 "/UPDATE" 0 +2
  StrCpy $2 " --update"
  ExecWait '"$PLUGINSDIR\app\RoomCast.exe" --setup$2'
  SetOutPath "$TEMP"
  done:
SectionEnd
