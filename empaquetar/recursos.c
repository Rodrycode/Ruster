// Pone el icono y los datos de Ruster en electron.exe. recursos.exe destino.exe (los lleva dentro él mismo).
#include <windows.h>
#include <stdio.h>
static HANDLE u; static HMODULE yo; static LPWSTR grupos[32]; static int ng;
static BOOL CALLBACK nom(HMODULE m, LPCWSTR t, LPWSTR n, LONG_PTR p) { if (ng < 32) grupos[ng++] = IS_INTRESOURCE(n) ? n : _wcsdup(n); return TRUE; }
static BOOL CALLBACK copia(HMODULE m, LPCWSTR t, LPWSTR n, LONG_PTR p) { HRSRC r = FindResourceW(m, n, t); void *d = LockResource(LoadResource(m, r)); DWORD s = SizeofResource(m, r); if (p) { for (int i = 0; i < ng; i++) if (!UpdateResourceW(u, t, grupos[i], 1033, d, s)) exit(3); } else if (!UpdateResourceW(u, t, n, 1033, d, s)) exit(4); return TRUE; }
int wmain(int c, wchar_t **v) {
  HMODULE m = LoadLibraryExW(v[1], 0, LOAD_LIBRARY_AS_DATAFILE); if (!m) return 1; EnumResourceNamesW(m, (LPCWSTR)RT_GROUP_ICON, nom, 0); FreeLibrary(m); yo = GetModuleHandleW(0);
  u = BeginUpdateResourceW(v[1], FALSE); if (!u) return 2; EnumResourceNamesW(yo, (LPCWSTR)RT_ICON, copia, 0); EnumResourceNamesW(yo, (LPCWSTR)RT_GROUP_ICON, copia, 1); EnumResourceNamesW(yo, (LPCWSTR)RT_VERSION, copia, 0);
  if (!EndUpdateResourceW(u, FALSE)) return 5; printf("grupos de iconos: %d\n", ng); return 0; }
