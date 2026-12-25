//! reglas carpeta-de-listas salida.json
//! En el iPhone no se puede mirar cada petición: WebKit pide de antemano una lista de reglas. Salen dos grupos, lo que se corta y
//! las excepciones, porque la aplicación reparte lo primero en trozos y cada trozo necesita todas las excepciones detrás.
use adblock::{
    content_blocking::{ignore_previous_fp_documents, CbAction, CbLoadType, CbRule, CbRuleEquivalent, CbType},
    lists::{parse_filter, ParseOptions, ParsedFilter},
};
use std::{collections::HashSet, env, fs};

fn vale(c: &str) -> bool {
    c.split("||").any(|o| {
        o.split("&&").all(|x| {
            let x = x.trim();
            let si = |y: &str| ["ext_ublock", "env_safari", "env_mobile"].contains(&y);
            x.strip_prefix('!').map_or(si(x), |y| !si(y.trim()))
        })
    })
}

fn main() {
    let a: Vec<String> = env::args().collect();
    let (mut corta, mut deja, mut ya, mut no) = (vec![], vec![], HashSet::new(), 0usize);
    let mut l: Vec<_> = fs::read_dir(&a[1]).unwrap().map(|x| x.unwrap().path()).collect();
    l.sort();
    for f in l {
        let n = f.file_name().unwrap().to_string_lossy().into_owned();
        if !n.ends_with(".txt") {
            continue;
        }
        // Igual que en el ordenador: lo que una web carga de sí misma solo lo cortan las listas revisadas por Brave.
        let (propias, solo_deja) = (n.contains("firstparty"), n.ends_with("_unbreak.txt"));
        let t = fs::read_to_string(&f).unwrap();
        let mut pila: Vec<bool> = vec![];
        for r in t.lines().map(str::trim) {
            if let Some(c) = r.strip_prefix("!#if ") {
                pila.push(vale(c));
                continue;
            }
            if r == "!#else" {
                if let Some(u) = pila.last_mut() {
                    *u = !*u
                }
                continue;
            }
            if r == "!#endif" {
                pila.pop();
                continue;
            }
            if pila.iter().any(|x| !x)
                || r.is_empty()
                || r.starts_with(['!', '['])
                || r.contains("##")
                || r.contains("#@")
                || r.contains("#?#")
                || solo_deja && !r.starts_with("@@")
            {
                continue;
            }
            let Ok(ParsedFilter::Network(f)) = parse_filter(r, true, ParseOptions::default()) else {
                no += 1;
                continue;
            };
            let Ok(e) = CbRuleEquivalent::try_from(ParsedFilter::Network(f)) else {
                no += 1;
                continue;
            };
            for mut x in e.into_iter() {
                let libra = matches!(x.action, CbAction { typ: CbType::IgnorePreviousRules, .. });
                if !libra && !propias && x.trigger.if_domain.is_none() {
                    if x.trigger.load_type.contains(&CbLoadType::FirstParty) {
                        continue;
                    }
                    if x.trigger.load_type.is_empty() {
                        x.trigger.load_type = vec![CbLoadType::ThirdParty]
                    }
                }
                let s = serde_json::to_string::<CbRule>(&x).unwrap();
                if ya.insert(s.clone()) {
                    if libra {
                        deja.push(s)
                    } else {
                        corta.push(s)
                    }
                }
            }
        }
    }
    // Con la carpeta equivocada saldría una aplicación sin escudo, y no se notaría hasta usarla.
    assert!(corta.len() > 10_000, "solo han salido {} reglas: ¿es esa la carpeta de las listas?", corta.len());
    // Una web a la que se entra a propósito se abre siempre.
    deja.push(serde_json::to_string(&ignore_previous_fp_documents()).unwrap());
    fs::write(&a[2], format!("{{\"corta\":[{}],\"deja\":[{}]}}", corta.join(","), deja.join(","))).unwrap();
    println!("{} reglas, {} excepciones, {no} sin equivalente", corta.len(), deja.len());
}
