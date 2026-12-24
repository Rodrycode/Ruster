Unicode true
!include MUI2.nsh
!include WinVer.nsh
!include x64.nsh
Name "Ruster"
OutFile "${SALIDA}"
InstallDir "$LOCALAPPDATA\Programs\Ruster"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SetCompressorDictSize 64
!define MUI_ICON "icono.ico"
!define MUI_UNICON "icono.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\ruster.exe"
!define U "Software\Microsoft\Windows\CurrentVersion\Uninstall\Ruster"
!define N "Software\Clients\StartMenuInternet\Ruster"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Spanish"
VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=${LANG_SPANISH} "ProductName" "Ruster"
VIAddVersionKey /LANG=${LANG_SPANISH} "FileDescription" "Instalador de Ruster"
VIAddVersionKey /LANG=${LANG_SPANISH} "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=${LANG_SPANISH} "LegalCopyright" "MPL 2.0"
!macro CERRADO P
Function ${P}Cerrado
  otra:
  IfFileExists "$INSTDIR\ruster.exe" 0 fin
  ClearErrors
  FileOpen $0 "$INSTDIR\ruster.exe" a
  IfErrors 0 libre
  MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "Ruster está abierto. Ciérralo y pulsa Reintentar." /SD IDCANCEL IDRETRY otra
  Abort
  libre:
  FileClose $0
  fin:
FunctionEnd
!macroend
!insertmacro CERRADO ""
!insertmacro CERRADO "un."
Function .onInit
  ${IfNot} ${RunningX64}
!ifdef WIN7
  ${OrIfNot} ${AtLeastWin7}
    MessageBox MB_ICONSTOP "Ruster necesita Windows 7 o posterior, de 64 bits." /SD IDOK
    Abort
  ${EndIf}
  ${If} ${AtLeastWin10}
    MessageBox MB_ICONSTOP "Este instalador es para Windows 7 y 8. Usa el de Windows 10 y 11, que lleva un motor al día." /SD IDOK
    Abort
  ${EndIf}
!else
  ${OrIfNot} ${AtLeastWin10}
    MessageBox MB_ICONSTOP "Este instalador es para Windows 10 y 11. Para Windows 7 hay otro aparte." /SD IDOK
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
  WriteRegStr HKCU "Software\Classes\RusterHTML" "" "Documento de Ruster"
  WriteRegStr HKCU "Software\Classes\RusterHTML\DefaultIcon" "" "$INSTDIR\ruster.exe,0"
  WriteRegStr HKCU "Software\Classes\RusterHTML\shell\open\command" "" '"$INSTDIR\ruster.exe" "%1"'
  WriteRegStr HKCU "${N}" "" "Ruster"
  WriteRegStr HKCU "${N}\DefaultIcon" "" "$INSTDIR\ruster.exe,0"
  WriteRegStr HKCU "${N}\shell\open\command" "" '"$INSTDIR\ruster.exe"'
  WriteRegStr HKCU "${N}\Capabilities" "ApplicationName" "Ruster"
  WriteRegStr HKCU "${N}\Capabilities" "ApplicationDescription" "Navegador web con bloqueo de anuncios"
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
