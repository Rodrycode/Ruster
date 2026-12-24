// api-ms-win-core-path-l1-1-0.dll para Windows 7: las tres funciones que pide python311.dll y que Windows trae desde el 8.
// Rutas largas («\\?\») incluidas. Compilar con pathcch.def.
#include <windows.h>
#define LARGO 32768
typedef HRESULT R;
static int sep(WCHAR c) { return c == L'\\' || c == L'/'; }
/// Dónde acaba la raíz: «C:\», «\\servidor\recurso\», «\\?\C:\», «\\?\UNC\servidor\recurso\», «\».
static const WCHAR *raiz(const WCHAR *p) {
    int unc = 0;
    if (sep(p[0]) && sep(p[1]) && p[2] == L'?' && sep(p[3])) { p += 4; if ((p[0] | 32) == L'u' && (p[1] | 32) == L'n' && (p[2] | 32) == L'c' && sep(p[3])) { p += 4; unc = 1; } }
    else if (sep(p[0]) && sep(p[1])) { p += 2; unc = 1; }
    if (unc) { for (int i = 0; i < 2; i++) { while (*p && !sep(*p)) p++; if (*p) p++; else break; } return p; }
    if (((p[0] | 32) >= L'a' && (p[0] | 32) <= L'z') && p[1] == L':') return p + 2 + (sep(p[2]) ? 1 : 0);
    return sep(p[0]) ? p + 1 : p;
}
R WINAPI PathCchSkipRoot(const WCHAR *p, const WCHAR **fin) { if (!p || !*p || !fin) return E_INVALIDARG; const WCHAR *r = raiz(p); if (r == p) return E_INVALIDARG; *fin = r; return S_OK; }
R WINAPI PathCchFindExtension(const WCHAR *p, size_t n, const WCHAR **ext) {
    if (!p || !ext || !n || n > LARGO) return E_INVALIDARG; const WCHAR *punto = 0; size_t i = 0;
    for (; i < n && p[i]; i++) { if (p[i] == L'.') punto = p + i; else if (sep(p[i]) || p[i] == L' ') punto = 0; }
    if (i == n) { *ext = 0; return E_INVALIDARG; } *ext = punto ? punto : p + i; return S_OK;
}
/// Une y simplifica «.» y «..», sin pasar de la raíz.
R WINAPI PathCchCombineEx(WCHAR *sale, size_t n, const WCHAR *a, const WCHAR *b, ULONG op) {
    if (!sale || !n || n > LARGO || (!a && !b)) return E_INVALIDARG; (void)op;
    size_t la = a ? lstrlenW(a) : 0, lb = b ? lstrlenW(b) : 0; WCHAR *t = HeapAlloc(GetProcessHeap(), 0, (la + lb + 3) * sizeof(WCHAR)); if (!t) return E_OUTOFMEMORY;
    size_t k = 0; int suelta = lb && sep(b[0]) && !sep(b[1]), entera = lb && raiz(b) != b && !suelta;
    if (la && !entera) { k = suelta ? (size_t)(raiz(a) - a) : la; for (size_t i = 0; i < k; i++) t[i] = a[i]; if (k && lb && !sep(t[k - 1])) t[k++] = L'\\'; }
    { const WCHAR *q = b; if (suelta && k) while (sep(*q)) q++; if (q) while (*q) t[k++] = *q++; } t[k] = 0;
    for (size_t i = 0; i < k; i++) if (t[i] == L'/') t[i] = L'\\';
    size_t r = raiz(t) - t, o = r, i = r;
    while (i < k) {
        size_t j = i; while (j < k && t[j] != L'\\') j++; size_t l = j - i; int mas = j < k;
        if (l == 1 && t[i] == L'.') { if (!mas && o > r) o--; }
        else if (l == 2 && t[i] == L'.' && t[i + 1] == L'.') { if (o > r) { o--; while (o > r && t[o - 1] != L'\\') o--; } if (!mas && o > r) o--; }
        else if (l || mas) { for (size_t x = 0; x < l; x++) t[o++] = t[i + x]; if (mas) t[o++] = L'\\'; }
        i = j + 1;
    }
    if (!o) t[o++] = L'\\'; t[o] = 0; R h = S_OK;
    if (o + 1 > n) { sale[0] = 0; h = HRESULT_FROM_WIN32(ERROR_INSUFFICIENT_BUFFER); } else for (size_t x = 0; x <= o; x++) sale[x] = t[x];
    HeapFree(GetProcessHeap(), 0, t); return h;
}
BOOL WINAPI DllMain(HINSTANCE h, DWORD m, LPVOID r) { (void)h; (void)m; (void)r; return TRUE; }
