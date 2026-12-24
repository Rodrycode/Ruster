#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>
uint8_t *_Nullable reservar(size_t n);
void liberar(uint8_t *_Nonnull p, size_t n);
size_t largo(void);
bool w_abrir(const uint8_t *_Nonnull p, size_t n);
bool w_recursos(const uint8_t *_Nonnull p, size_t n);
bool w_delicada(const uint8_t *_Nonnull p, size_t n);
const uint8_t *_Nullable w_visual(const uint8_t *_Nonnull p, size_t n);
