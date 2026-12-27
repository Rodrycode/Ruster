// El icono de Ruster en el Dock de Mac cuando está cerrado. Mientras está abierto lo pone él; al cerrarse, el Dock enseña el del
// paquete, salvo que la aplicación lleve un complemento como este (NSDockTilePlugIn), que carga el propio Dock.
// Pinta la imagen que deja app/windows/appearance.js. Sin ella no toca nada, y sale el de siempre.
// En C y con lo justo declarado a mano: así se compila en Linux sin nada de Apple.
typedef void *id;
typedef const char *sel;
typedef struct { double x, y, ancho, alto; } marco;
extern id objc_getClass(const char *), objc_allocateClassPair(id, const char *, unsigned long);
extern id objc_getProtocol(const char *);
extern sel sel_registerName(const char *);
extern void objc_registerClassPair(id), objc_msgSend(void);
extern signed char class_addMethod(id, sel, void *, const char *), class_addProtocol(id, id);
#define M(t, ...) ((t(*)(id, sel, ##__VA_ARGS__))objc_msgSend)
#define S(x) sel_registerName(x)

static id ficha;
static id texto(const char *t) { return M(id, const char *)(objc_getClass("NSString"), S("stringWithUTF8String:"), t); }
static id nuevo(const char *c) { return M(id)(objc_getClass(c), S("alloc")); }

static void pinta(void) {
  if (!ficha) return;
  id f = M(id)(texto("~/Library/Application Support/Ruster/icono-dock.png"), S("stringByExpandingTildeInPath")),
     imagen = M(id, id)(nuevo("NSImage"), S("initWithContentsOfFile:"), f), vista = 0;
  if (imagen) {
    marco m = {0, 0, 128, 128};
    vista = M(id, marco)(nuevo("NSImageView"), S("initWithFrame:"), m);
    M(void, id)(vista, S("setImage:"), imagen);
    M(void, unsigned long)(vista, S("setImageScaling:"), 3); // Entera, a lo que mida el Dock.
    M(void)(imagen, S("release"));
  }
  M(void, id)(ficha, S("setContentView:"), vista);
  M(void)(ficha, S("display"));
  if (vista) M(void)(vista, S("release"));
}
/// Lo llama el Dock: con su ficha al cargarlo, y con nada al quitar Ruster de él.
static void ponFicha(id yo, sel _, id t) {
  id avisos = M(id)(objc_getClass("NSDistributedNotificationCenter"), S("defaultCenter"));
  M(void, id)(avisos, S("removeObserver:"), yo);
  if (t) M(id)(t, S("retain"));
  if (ficha) M(void)(ficha, S("release"));
  ficha = t;
  if (!t) return;
  M(void, id, sel, id, id)(avisos, S("addObserver:selector:name:object:"), yo, S("cambia:"), texto("com.yuanxrodry.ruster.icono"), (id)0);
  pinta();
}
static void cambia(id yo, sel _, id aviso) { pinta(); }

__attribute__((constructor)) static void apunta(void) {
  id c = objc_allocateClassPair(objc_getClass("NSObject"), "RusterDock", 0), p = objc_getProtocol("NSDockTilePlugIn");
  if (!c) return;
  if (p) class_addProtocol(c, p);
  class_addMethod(c, S("setDockTile:"), (void *)ponFicha, "v@:@");
  class_addMethod(c, S("cambia:"), (void *)cambia, "v@:@");
  objc_registerClassPair(c);
}
