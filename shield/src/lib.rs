//! El escudo: qué peticiones se bloquean y qué huecos se esconden. Usa `adblock`, el motor de Brave.
//! JavaScript le pasa textos por memoria (`reservar`) y recoge la respuesta en la dirección devuelta, de `largo` bytes.
mod sites;
use adblock::{lists::FilterSet, request::Request, resources::Resource, Engine};
use std::{cell::RefCell, collections::HashSet};

struct Motores {
    red: Engine,
    /// Para lo que una web carga de sí misma: las listas revisadas por Brave y las reglas hechas para esa web.
    red_propia: Engine,
    visual: Engine,
    visual_propia: Engine,
}

thread_local! {
    static M: RefCell<Option<Motores>> = const { RefCell::new(None) };
    /// Lo que se entrega en lugar de lo bloqueado y los retoques que llevan las listas. De uBlock Origin y Brave.
    static RECURSOS: RefCell<Vec<Resource>> = const { RefCell::new(Vec::new()) };
    static SALIDA: RefCell<Vec<u8>> = const { RefCell::new(Vec::new()) };
}

fn responde(general: &Engine, propias: &Engine, pregunta: &str) -> Option<String> {
    #[derive(serde::Deserialize)]
    struct Pregunta {
        t: String,
        u: String,
        #[serde(default)]
        c: Vec<String>,
        #[serde(default)]
        i: Vec<String>,
    }
    let p: Pregunta = serde_json::from_str(pregunta).ok()?;
    let (g, s) = (general.url_cosmetic_resources(&p.u), propias.url_cosmetic_resources(&p.u));
    if p.t == "web" {
        let libres: HashSet<_> = g.exceptions.union(&s.exceptions).collect();
        let quita = |l: HashSet<String>| l.into_iter().filter(|x| !libres.contains(x)).collect::<Vec<_>>();
        return serde_json::json!({"fijos": quita(s.hide_selectors), "criba": quita(g.hide_selectors), "genericas": !g.generichide}).to_string().into();
    }
    if p.t == "guion" {
        // Cada motor lleva sus propias funciones: van por separado para que no se pisen.
        let t: String = [g.injected_script, s.injected_script]
            .iter()
            .filter(|x| !x.is_empty())
            .map(|x| format!("(function(){{const scriptletGlobals={{}};\n{x}}})();\n"))
            .collect();
        return Some(t);
    }
    let mut l = vec![];
    if !g.generichide {
        l = general.hidden_class_id_selectors(&p.c, &p.i, &g.exceptions);
        l.extend(propias.hidden_class_id_selectors(&p.c, &p.i, &g.exceptions));
        l.retain(|x| !s.exceptions.contains(x));
    }
    Some(serde_json::json!({"criba": l}).to_string())
}

/// Quita de una lista lo que es solo para otros programas (`!#if`) y las reglas que aquí se entenderían al revés.
fn util(t: &str) -> Vec<&str> {
    fn vale(c: &str) -> bool {
        c.split("||").any(|o| {
            o.split("&&").all(|x| {
                let x = x.trim();
                let si = |y: &str| ["ext_ublock", "env_chromium", "cap_user_stylesheet"].contains(&y);
                x.strip_prefix('!').map_or(si(x), |y| !si(y.trim()))
            })
        })
    }
    const NO: [&str; 14] = [
        "removeparam",
        "csp",
        "permissions",
        "replace",
        "header",
        "to",
        "denyallow",
        "method",
        "popunder",
        "ipaddress",
        "uritransform",
        "urlskip",
        "requestheader",
        "reason",
    ];
    let mut pila: Vec<bool> = vec![];
    let mut v = vec![];
    for l in t.lines().map(str::trim) {
        if let Some(c) = l.strip_prefix("!#if ") {
            pila.push(vale(c));
        } else if l == "!#else" {
            if let Some(u) = pila.last_mut() {
                *u = !*u;
            }
        } else if l == "!#endif" {
            pila.pop();
        } else if pila.iter().all(|x| *x) && !l.is_empty() && !l.starts_with(['!', '[']) {
            let red = !l.contains("##") && !l.contains("#@");
            if !(red
                && l.rsplit_once('$')
                    .is_some_and(|(_, o)| o.split(',').any(|x| NO.contains(&x.split('=').next().unwrap_or("")))))
            {
                v.push(l);
            }
        }
    }
    v
}

fn es_visual(l: &str) -> bool {
    l.contains("##") || l.contains("#@#") || l.contains("#?#") || l.contains("#$#") || l.contains("#%#")
}

fn sin_genericas(l: &str) -> bool {
    l.starts_with("@@")
        && l.rsplit_once('$')
            .is_some_and(|(_, o)| o.split(',').any(|x| ["generichide", "ghide", "elemhide", "ehide"].contains(&x)))
}

/// Un fondo o un vídeo servido desde otra dirección de la misma marca (marca.net en marca.com) es de la propia web.
fn misma_marca(linea: &str) -> Option<String> {
    let (r, op) = linea.strip_prefix("||")?.rsplit_once('$')?;
    if !op.split(',').all(|o| ["image", "media", "stylesheet", "font"].contains(&o)) {
        return None;
    }
    let h = r.split(['/', '^', '*', ':']).next()?;
    let marca = h.rsplit('.').nth(1).filter(|m| m.len() > 3)?;
    let webs: Vec<String> =
        ["com", "es", "net", "org", "io", "co", "eu", "tv", "app"].iter().map(|t| format!("~{marca}.{t}")).collect();
    Some(format!("{linea},domain={}", webs.join("|")))
}

/// De la lista que arregla webs: las excepciones y los retoques, no los bloqueos. Se conservan los `!#if`.
fn solo_excepciones(t: &str) -> String {
    t.lines()
        .filter(|l| {
            l.starts_with("@@")
                || l.starts_with("!#")
                || !l.starts_with('!') && (l.contains("#@#") || l.contains("##+js(") || l.contains("redirect-rule="))
        })
        .fold(String::new(), |s, l| s + l + "\n")
}

/// Los cuatro motores ya preparados, uno detrás de otro y con su tamaño delante.
pub fn construir(listas: &[String], propias: &[String], desbloqueos: &[String]) -> Vec<u8> {
    let des: Vec<String> = desbloqueos.iter().map(|t| solo_excepciones(t)).collect();
    let generales: Vec<&str> = listas.iter().chain(&des).flat_map(|l| util(l)).collect();
    let suyas: Vec<&str> = propias.iter().flat_map(|l| util(l)).collect();
    let red = |l: &&str| !es_visual(l) && !sin_genericas(l);
    let para_una = |l: &str| {
        l.rsplit_once('$').is_some_and(|(_, o)| {
            o.split(',').any(|x| {
                x.strip_prefix("domain=")
                    .or(x.strip_prefix("from="))
                    .is_some_and(|d| d.split('|').any(|y| !y.starts_with('~')))
            })
        })
    };
    let libre = |l: &str| l.starts_with("@@") || l.contains("badfilter");
    let hacer = |r: Vec<String>| {
        let mut f = FilterSet::new(false);
        f.add_filters(r, Default::default());
        Engine::from_filter_set(f, true).serialize().unwrap_or_default()
    };
    let visual = |l: &[&str], mas: &[&str]| {
        hacer(
            l.iter()
                .chain(mas.iter().filter(|x| x.contains("#@#") || sin_genericas(x)))
                .filter(|x| es_visual(x) || sin_genericas(x))
                .map(|x| {
                    if sin_genericas(x) {
                        x.rsplit_once('$').map_or(x.to_string(), |(a, o)| {
                            // Todas se tratan igual, sin perder para qué webs valen.
                            let o: Vec<&str> = o
                                .split(',')
                                .map(|y| if ["ghide", "elemhide", "ehide"].contains(&y) { "generichide" } else { y })
                                .collect();
                            format!("{a}${}", o.join(","))
                        })
                    } else {
                        x.to_string()
                    }
                })
                .collect(),
        )
    };
    let partes = [
        hacer(
            generales
                .iter()
                .filter(|l| red(l))
                .map(|l| misma_marca(l).unwrap_or_else(|| l.to_string()))
                .chain(suyas.iter().filter(|l| red(l) && libre(l)).map(|l| l.to_string()))
                .collect(),
        ),
        hacer(
            suyas
                .iter()
                .filter(|l| red(l))
                .chain(generales.iter().filter(|l| red(l) && (libre(l) || para_una(l))))
                .map(|l| l.to_string())
                .collect(),
        ),
        visual(&generales, &suyas),
        visual(&suyas, &generales),
    ];
    partes.iter().flat_map(|p| (p.len() as u32).to_le_bytes().into_iter().chain(p.iter().copied())).collect()
}

pub fn abrir(mut b: &[u8]) -> bool {
    let mut v = vec![];
    while b.len() >= 4 && v.len() < 4 {
        let n = u32::from_le_bytes([b[0], b[1], b[2], b[3]]) as usize;
        let Some(p) = b.get(4..4 + n) else { return false };
        let mut e = Engine::new(true);
        if e.deserialize(p).is_err() {
            return false;
        }
        v.push(e);
        b = &b[4 + n..];
    }
    let Ok([red, red_propia, visual, visual_propia]) = <[Engine; 4]>::try_from(v) else { return false };
    let [mut red, mut red_propia, mut visual, mut visual_propia] = [red, red_propia, visual, visual_propia];
    RECURSOS.with(|r| {
        let r = r.borrow();
        for e in [&mut red, &mut red_propia] {
            e.use_resources(r.iter().filter(|x| x.kind.supports_redirect() && x.dependencies.is_empty()).cloned());
        }
        for e in [&mut visual, &mut visual_propia] {
            e.use_resources(r.iter().cloned());
        }
    });
    M.with(|m| *m.borrow_mut() = Some(Motores { red, red_propia, visual, visual_propia }));
    true
}

pub enum Que {
    Pasa,
    Corta,
    /// Una pieza inofensiva en su lugar: la web la encuentra, sigue adelante y no hay anuncio.
    Cambia(String),
}

pub fn decide(url: &str, pagina: &str, tipo: &str) -> Que {
    // Una pasarela de pago pasa siempre, vaya donde vaya.
    if url.split('/').nth(2).is_some_and(sites::pago) {
        return Que::Pasa;
    }
    M.with(|m| {
        let (m, Ok(r)) = (m.borrow(), Request::new(url, pagina, tipo)) else { return Que::Pasa };
        let Some(m) = m.as_ref() else { return Que::Pasa };
        let g = r.is_third_party.then(|| m.red.check_network_request(&r));
        let s = m.red_propia.check_network_request(&r);
        if !s.matched && !g.as_ref().is_some_and(|x| x.matched) {
            return Que::Pasa;
        }
        g.and_then(|x| x.redirect).or(s.redirect).map_or(Que::Corta, Que::Cambia)
    })
}

pub fn bloquea(url: &str, pagina: &str, tipo: &str) -> bool {
    !matches!(decide(url, pagina, tipo), Que::Pasa)
}

pub fn recursos(json: &str) -> bool {
    serde_json::from_str(json).map(|l| RECURSOS.with(|r| *r.borrow_mut() = l)).is_ok()
}

pub fn visual(pregunta: &str) -> String {
    M.with(|m| m.borrow().as_ref().and_then(|m| responde(&m.visual, &m.visual_propia, pregunta)))
        .unwrap_or_else(|| r#"{"fijos":[],"criba":[],"genericas":false}"#.into())
}

fn dejar(v: Vec<u8>) -> *const u8 {
    SALIDA.with(|s| {
        *s.borrow_mut() = v;
        s.borrow().as_ptr()
    })
}

fn leer<'a>(p: *const u8, n: usize) -> &'a [u8] {
    unsafe { std::slice::from_raw_parts(p, n) }
}

fn partes<'a>(p: *const u8, n: usize) -> Vec<&'a str> {
    std::str::from_utf8(leer(p, n)).unwrap_or("").split('\0').collect()
}

#[no_mangle]
pub extern "C" fn reservar(n: usize) -> *mut u8 {
    Box::leak(vec![0u8; n].into_boxed_slice()).as_mut_ptr()
}

/// # Safety
/// `p` y `n` vienen de `reservar`.
#[no_mangle]
pub unsafe extern "C" fn liberar(p: *mut u8, n: usize) {
    drop(Box::from_raw(std::ptr::slice_from_raw_parts_mut(p, n)));
}

#[no_mangle]
pub extern "C" fn largo() -> usize {
    SALIDA.with(|s| s.borrow().len())
}

/// Las listas, separadas por un cero; delante de cada una, su clase: `g` general, `p` propia, `d` desbloqueo.
#[no_mangle]
pub extern "C" fn w_construir(p: *const u8, n: usize) -> *const u8 {
    let t = partes(p, n);
    let de = |c: char| t.iter().filter_map(|x| x.strip_prefix(c)).map(String::from).collect::<Vec<_>>();
    dejar(construir(&de('g'), &de('p'), &de('d')))
}

#[no_mangle]
pub extern "C" fn w_abrir(p: *const u8, n: usize) -> bool {
    abrir(leer(p, n))
}

#[no_mangle]
pub extern "C" fn w_bloquea(p: *const u8, n: usize) -> bool {
    matches!(partes(p, n)[..], [u, g, t] if bloquea(u, g, t))
}

/// Vacío, pasa; `-`, se corta; otra cosa, la dirección de lo que va en su lugar.
#[no_mangle]
pub extern "C" fn w_decide(p: *const u8, n: usize) -> *const u8 {
    dejar(match partes(p, n)[..] {
        [u, g, t] => match decide(u, g, t) {
            Que::Pasa => vec![],
            Que::Corta => b"-".to_vec(),
            Que::Cambia(d) => d.into_bytes(),
        },
        _ => vec![],
    })
}

/// Antes de `w_abrir`.
#[no_mangle]
pub extern "C" fn w_recursos(p: *const u8, n: usize) -> bool {
    std::str::from_utf8(leer(p, n)).is_ok_and(recursos)
}

#[no_mangle]
pub extern "C" fn w_visual(p: *const u8, n: usize) -> *const u8 {
    dejar(visual(partes(p, n)[0]).into_bytes())
}

/// Banco, pago, sitio oficial o reproductor: ahí el escudo empieza apagado.
#[no_mangle]
pub extern "C" fn w_delicada(p: *const u8, n: usize) -> bool {
    sites::delicada(partes(p, n)[0])
}

#[cfg(test)]
mod pruebas {
    use super::*;

    #[test]
    fn criterio_de_brave() {
        let g = "||anuncios.com^\n||fondos.marcas.net$image\n||marcas.net^$image\n/publi.js$domain=web.com\n||fuera.com^\n||fuera.com^$badfilter\n##.ads\na.com##.solo\n||paypal.com^$third-party\n";
        assert!(abrir(&construir(
            &[g.into()],
            &["/propio-ads.js\nweb.com##.suyo\n".into()],
            &["||nada.com^\n@@||anuncios.com/bueno.js\n".into()]
        )));
        let b = |u: &str, p: &str, t: &str| bloquea(u, p, t);
        assert!(b("https://anuncios.com/a.js", "https://web.com/", "script"));
        assert!(!b("https://anuncios.com/bueno.js", "https://web.com/", "script"));
        assert!(!b("https://anuncios.com/a.js", "https://anuncios.com/", "script"));
        assert!(!b("https://fondos.marcas.net/a.jpg", "https://marcas.com/", "image"));
        assert!(b("https://fondos.marcas.net/a.jpg", "https://otra.com/", "image"));
        assert!(
            b("https://web.com/publi.js", "https://web.com/", "script")
                && !b("https://otra.com/publi.js", "https://otra.com/", "script")
        );
        assert!(b("https://otra.com/propio-ads.js", "https://otra.com/", "script"));
        assert!(
            !b("https://fuera.com/x.js", "https://web.com/", "script")
                && !b("https://nada.com/x.js", "https://web.com/", "script")
        );
        assert!(!b("https://www.paypal.com/sdk/js", "https://web.com/", "script"));
        assert!(visual(r#"{"t":"nombres","u":"https://x.com/","c":["ads","nada"]}"#).contains(".ads"));
        assert!(
            visual(r#"{"t":"web","u":"https://a.com/"}"#).contains(".solo")
                && visual(r#"{"t":"web","u":"https://web.com/"}"#).contains(".suyo")
        );
        assert!(abrir(&construir(
            &["||a.com^\n##.ads\n@@*$ghide,domain=libre.com\n".into()],
            &["/x-ads.js\n".into()],
            &[]
        )));
        let g = |u: &str| visual(&format!(r#"{{"t":"nombres","u":"{u}","c":["ads"]}}"#)).contains(".ads");
        assert!(g("https://otra.com/") && !g("https://libre.com/"));
    }

    #[test]
    fn piezas_y_retoques() {
        assert!(recursos(include_str!("../../app/shield/resources.json")));
        let g = "||googletagmanager.com^\n*$script,redirect-rule=googletagmanager_gtm.js,domain=~nada.com\n||ads.com/a.js$script,redirect=noop.js\nweb.com##+js(set-constant, conAnuncios, false)\nlibre.com##+js(set-constant, x, false)\nweb.com##+js(trusted-set-constant, y, 1)\n!#if env_chromium\n||chromium.com^\n!#endif\n!#if env_firefox\n||firefox.com^\n!#endif\n";
        assert!(abrir(&construir(
            &[g.into()],
            &[],
            &["libre.com#@#+js(set-constant, x, false)\n||corta.com^\n!#if env_firefox\n@@||chromium.com^\n!#endif\n"
                .into()]
        )));
        let d = |u: &str| match decide(u, "https://web.com/", "script") {
            Que::Pasa => String::new(),
            Que::Corta => "-".into(),
            Que::Cambia(x) => x,
        };
        assert!(d("https://www.googletagmanager.com/gtm.js?id=1").starts_with("data:application/javascript;base64,"));
        assert!(d("https://ads.com/a.js").starts_with("data:application/javascript"));
        assert_eq!(d("https://normal.com/a.js"), "");
        assert_eq!(d("https://corta.com/a.js"), "");
        assert_ne!(d("https://chromium.com/a.js"), "");
        assert_eq!(d("https://firefox.com/a.js"), "");
        let v = |h: &str| visual(&format!(r#"{{"t":"guion","u":"https://{h}/"}}"#));
        assert!(v("web.com").contains("conAnuncios") && v("web.com").contains("trustedSetConstant"));
        assert_eq!(v("libre.com"), "");
        assert_eq!(v("otra.com"), "");
    }
}
