Unicode true
!include MUI2.nsh
!include WinVer.nsh
!include x64.nsh
!include FileFunc.nsh
Name "Ruster"
OutFile "${SALIDA}"
InstallDir "$LOCALAPPDATA\Programs\Ruster"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SetCompressorDictSize 64
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\ruster.exe"
!define U "Software\Microsoft\Windows\CurrentVersion\Uninstall\Ruster"
!define N "Software\Clients\StartMenuInternet\Ruster"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
; El primero es el que sale si Windows está en otro idioma: inglés, como en Ruster.
!insertmacro MUI_LANGUAGE "English"
!insertmacro MUI_LANGUAGE "Spanish"
!macro TEXTO N ES EN
LangString ${N} ${LANG_SPANISH} "${ES}"
LangString ${N} ${LANG_ENGLISH} "${EN}"
!macroend
!insertmacro TEXTO ABIERTO "Ruster está abierto. Ciérralo y pulsa Reintentar." "Ruster is open. Close it and click Retry."
!insertmacro TEXTO DOCUMENTO "Documento de Ruster" "Ruster document"
!insertmacro TEXTO QUE_ES "Navegador web con bloqueo de anuncios" "Web browser with ad blocking"
!ifdef WIN7
!insertmacro TEXTO MUY_VIEJO "Ruster necesita Windows 7 o posterior, de 64 bits." "Ruster needs 64-bit Windows 7 or later."
!insertmacro TEXTO MUY_NUEVO "Este instalador es para Windows 7 y 8. Usa el de Windows 10 y 11, que lleva un motor al día." "This installer is for Windows 7 and 8. Use the one for Windows 10 and 11, which has an up-to-date engine."
!else
!insertmacro TEXTO MUY_VIEJO "Este instalador es para Windows 10 y 11. Para Windows 7 hay otro aparte." "This installer is for Windows 10 and 11. There is a separate one for Windows 7."
!endif
VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=${LANG_SPANISH} "ProductName" "Ruster"
VIAddVersionKey /LANG=${LANG_SPANISH} "FileDescription" "Instalador de Ruster"
VIAddVersionKey /LANG=${LANG_SPANISH} "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=${LANG_SPANISH} "LegalCopyright" "MPL 2.0"
VIAddVersionKey /LANG=${LANG_ENGLISH} "ProductName" "Ruster"
VIAddVersionKey /LANG=${LANG_ENGLISH} "FileDescription" "Ruster installer"
VIAddVersionKey /LANG=${LANG_ENGLISH} "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=${LANG_ENGLISH} "LegalCopyright" "MPL 2.0"
; Con /S /ACTUALIZA lo lanza el propio Ruster al cerrarse: se le espera hasta dos minutos y, al acabar, se vuelve a abrir.
Var Actualiza
Var Espera
!macro CERRADO P
Function ${P}Cerrado
  otra:
  IfFileExists "$INSTDIR\ruster.exe" 0 fin
  ClearErrors
  FileOpen $0 "$INSTDIR\ruster.exe" a
  IfErrors 0 libre
  ${If} $Actualiza == 1
    IntOp $Espera $Espera + 1
    ${If} $Espera < 240
      Sleep 500
      Goto otra
    ${EndIf}
    Exec '"$INSTDIR\ruster.exe"'
    Abort
  ${EndIf}
  MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$(ABIERTO)" /SD IDCANCEL IDRETRY otra
  Abort
  libre:
  FileClose $0
  fin:
FunctionEnd
!macroend
!insertmacro CERRADO ""
!insertmacro CERRADO "un."
Function .onInit
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/ACTUALIZA" $R1
  ${IfNot} ${Errors}
    StrCpy $Actualiza 1
  ${EndIf}
  ${IfNot} ${RunningX64}
!ifdef WIN7
  ${OrIfNot} ${AtLeastWin7}
    MessageBox MB_ICONSTOP "$(MUY_VIEJO)" /SD IDOK
    Abort
  ${EndIf}
  ${If} ${AtLeastWin10}
    MessageBox MB_ICONSTOP "$(MUY_NUEVO)" /SD IDOK
    Abort
  ${EndIf}
!else
  ${OrIfNot} ${AtLeastWin10}
    MessageBox MB_ICONSTOP "$(MUY_VIEJO)" /SD IDOK
    Abort
  ${EndIf}
!endif
FunctionEnd
Section
  Call Cerrado
  RMDir /r "$INSTDIR\resources"
  Delete "$INSTDIR\WebView2Loader.dll"
  SetOutPath $INSTDIR
  File /r "${ORIGEN}\*"
  CreateShortcut "$SMPROGRAMS\Ruster.lnk" "$INSTDIR\ruster.exe"
  CreateShortcut "$DESKTOP\Ruster.lnk" "$INSTDIR\ruster.exe"
  CreateShortcut "$SMPROGRAMS\WhatsApp Web (Ruster).lnk" "$INSTDIR\ruster.exe" "--app=whatsapp"
  WriteUninstaller "$INSTDIR\desinstalar.exe"
  WriteRegStr HKCU "${U}" "DisplayName" "Ruster"
  WriteRegStr HKCU "${U}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${U}" "DisplayIcon" "$INSTDIR\ruster.exe"
  WriteRegStr HKCU "${U}" "UninstallString" '"$INSTDIR\desinstalar.exe"'
  ; Para que Windows lo ofrezca como navegador predeterminado.
  WriteRegStr HKCU "Software\Classes\RusterHTML" "" "$(DOCUMENTO)"
  WriteRegStr HKCU "Software\Classes\RusterHTML\DefaultIcon" "" "$INSTDIR\ruster.exe,0"
  WriteRegStr HKCU "Software\Classes\RusterHTML\shell\open\command" "" '"$INSTDIR\ruster.exe" "%1"'
  WriteRegStr HKCU "${N}" "" "Ruster"
  WriteRegStr HKCU "${N}\DefaultIcon" "" "$INSTDIR\ruster.exe,0"
  WriteRegStr HKCU "${N}\shell\open\command" "" '"$INSTDIR\ruster.exe"'
  WriteRegStr HKCU "${N}\Capabilities" "ApplicationName" "Ruster"
  WriteRegStr HKCU "${N}\Capabilities" "ApplicationDescription" "$(QUE_ES)"
  WriteRegStr HKCU "${N}\Capabilities" "ApplicationIcon" "$INSTDIR\ruster.exe,0"
  WriteRegStr HKCU "${N}\Capabilities\StartMenu" "StartMenuInternet" "Ruster"
  WriteRegStr HKCU "${N}\Capabilities\URLAssociations" "http" "RusterHTML"
  WriteRegStr HKCU "${N}\Capabilities\URLAssociations" "https" "RusterHTML"
  WriteRegStr HKCU "${N}\Capabilities\FileAssociations" ".htm" "RusterHTML"
  WriteRegStr HKCU "${N}\Capabilities\FileAssociations" ".html" "RusterHTML"
  WriteRegStr HKCU "${N}\Capabilities\FileAssociations" ".pdf" "RusterHTML"
  WriteRegStr HKCU "${N}\Capabilities\FileAssociations" ".torrent" "RusterHTML"
  WriteRegStr HKCU "${N}\Capabilities\URLAssociations" "magnet" "RusterHTML"
  WriteRegStr HKCU "Software\RegisteredApplications" "Ruster" "${N}\Capabilities"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
  ${If} $Actualiza == 1
    Exec '"$INSTDIR\ruster.exe"'
  ${EndIf}
SectionEnd
Section Uninstall
  Call un.Cerrado
  ; La carpeta es solo del programa; los datos del usuario están en AppData\Roaming\Ruster y no se tocan.
  RMDir /r "$INSTDIR"
  Delete "$SMPROGRAMS\Ruster.lnk"
  Delete "$DESKTOP\Ruster.lnk"
  Delete "$SMPROGRAMS\WhatsApp Web (Ruster).lnk"
  DeleteRegKey HKCU "${U}"
  DeleteRegKey HKCU "${N}"
  DeleteRegKey HKCU "Software\Classes\RusterHTML"
  DeleteRegValue HKCU "Software\RegisteredApplications" "Ruster"
SectionEnd
