// Une Java con el escudo en Rust (shield/src/lib.rs), el mismo del ordenador. Todo se llama desde un solo hilo a la vez (Escudo.java).
#include <jni.h>
#include <stddef.h>
#include <stdint.h>
extern uint8_t *reservar(size_t n); extern void liberar(uint8_t *p, size_t n); extern size_t largo(void);
extern const uint8_t *w_construir(const uint8_t *, size_t), *w_decide(const uint8_t *, size_t), *w_visual(const uint8_t *, size_t);
extern _Bool w_abrir(const uint8_t *, size_t), w_recursos(const uint8_t *, size_t), w_delicada(const uint8_t *, size_t);

/// que: 0 construir, 1 abrir, 2 recursos, 3 decide, 4 visual, 5 delicada. Los de sí o no devuelven un byte.
JNIEXPORT jbyteArray JNICALL Java_com_yuanxrodry_ruster_Escudo_llama(JNIEnv *e, jclass c, jint que, jbyteArray b) {
    (void)c; jsize n = (*e)->GetArrayLength(e, b); uint8_t *p = reservar((size_t)n); (*e)->GetByteArrayRegion(e, b, 0, n, (jbyte *)p);
    const uint8_t *r = 0; uint8_t si = 0; size_t l = 1;
    switch (que) {
        case 0: r = w_construir(p, n); break; case 3: r = w_decide(p, n); break; case 4: r = w_visual(p, n); break;
        case 1: si = w_abrir(p, n); break; case 2: si = w_recursos(p, n); break; case 5: si = w_delicada(p, n); break;
    }
    if (r) l = largo(); else r = &si;
    jbyteArray s = (*e)->NewByteArray(e, (jsize)l); if (s && l) (*e)->SetByteArrayRegion(e, s, 0, (jsize)l, (const jbyte *)r);
    liberar(p, n); return s;
}
