// Lo que Rust pide para enseñar por dónde iba al fallar. Aquí no se enseña: el programa se cierra y ya está.
#include <stdint.h>
#define V(n) uintptr_t n(void) { return 0; }
int _Unwind_Backtrace(void *f, void *x) { (void)f; (void)x; return 5; }
V(_Unwind_GetIP) V(_Unwind_GetIPInfo) V(_Unwind_GetCFA) V(_Unwind_FindEnclosingFunction) V(_Unwind_GetLanguageSpecificData) V(_Unwind_GetRegionStart) V(_Unwind_GetTextRelBase) V(_Unwind_GetDataRelBase)
V(_Unwind_SetGR) V(_Unwind_SetIP) V(_Unwind_DeleteException) V(_Unwind_VRS_Get) V(_Unwind_VRS_Set) V(__gnu_unwind_frame)
_Noreturn void _Unwind_Resume(void *e) { (void)e; __builtin_trap(); }
int _Unwind_RaiseException(void *e) { (void)e; return 9; }
#ifdef __arm__
int __aeabi_unwind_cpp_pr0(void) { return 9; } int __aeabi_unwind_cpp_pr1(void) { return 9; } int __aeabi_unwind_cpp_pr2(void) { return 9; }
#endif
