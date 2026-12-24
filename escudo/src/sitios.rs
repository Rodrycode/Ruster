//! Webs donde el escudo empieza apagado. El mismo archivo vale para Linux y para la versión de Windows y Mac.

/// Webs donde el escudo empieza apagado: sus controles antifraude y sus firmas se parecen a los rastreadores.
const DELICADAS: &[&str] = &[
    // Administración, certificados y firma.
    "gob.es", "dgt.es", "seg-social.es", "agenciatributaria.es", "sepe.es", "fnmt.es", "dnielectronico.es", "boe.es", "bde.es", "cnmv.es", "policia.es",
    "guardiacivil.es", "poderjudicial.es", "redsara.es", "sedelectronica.es", "administracion.es", "correos.es", "registradores.org", "notariado.org",
    "europa.eu", "accv.es", "camerfirma.com", "izenpe.com", "izenpe.eus", "firmaprofesional.com", "aoc.cat", "ine.es",
    "gva.es", "dival.es", "valencia.es", "gencat.cat", "juntadeandalucia.es", "comunidad.madrid", "madrid.org", "madrid.es", "euskadi.eus",
    "xunta.gal", "xunta.es", "navarra.es", "carm.es", "aragon.es", "jcyl.es", "castillalamancha.es", "jccm.es", "juntaex.es", "larioja.org", "cantabria.es",
    "asturias.es", "caib.es", "gobiernodecanarias.org", "barcelona.cat", "bizkaia.eus", "gipuzkoa.eus", "araba.eus", "ceuta.es", "melilla.es",
    // Trabajo con Google y Microsoft: paneles que las listas confunden con lo que miden.
    "mail.google.com", "workspace.google.com", "admin.google.com", "analytics.google.com", "search.google.com", "ads.google.com", "tagmanager.google.com",
    "lookerstudio.google.com", "datastudio.google.com", "business.google.com", "merchants.google.com", "adsense.google.com", "cloud.google.com", "accounts.google.com",
    "myaccount.google.com", "docs.google.com", "drive.google.com", "calendar.google.com", "contacts.google.com", "chat.google.com", "keep.google.com", "meet.google.com",
    "business.facebook.com", "adsmanager.facebook.com", "office.com", "microsoft365.com", "outlook.com", "live.com", "microsoftonline.com", "teams.microsoft.com", "clarity.microsoft.com",
    // Correo: un mensaje en blanco es peor que un anuncio.
    "hotmail.com", "mail.yahoo.com", "login.yahoo.com", "mail.aol.com", "login.aol.com", "icloud.com", "proton.me", "gmx.es", "gmx.com", "gmx.net", "mail.com", "zoho.com", "zoho.eu",
    "outlook.office.com", "outlook.office365.com", "tuta.com", "fastmail.com", "mail.ionos.es", "email.ionos.es",
    // Bancos.
    "bbva.es", "bbva.com", "bancosantander.es", "santander.com", "gruposantander.es", "santander.es", "openbank.es", "caixabank.es", "caixabank.com", "lacaixa.es", "imagin.com",
    "bancsabadell.com", "bancosabadell.com", "sabadell.com", "bankinter.com", "bankinter.es", "ing.es", "ingdirect.es", "unicajabanco.es", "unicaja.es", "unicajabanco.com",
    "kutxabank.es", "kutxabank.com", "ibercaja.es", "abanca.com", "evobanco.com", "grupocajamar.com", "cajamar.es", "grupocooperativocajamar.es", "cajaruralcentral.es",
    "ruralvia.com", "cajarural.com", "ruralnostra.com", "laboralkutxa.com", "cajaingenieros.es", "caixa-enginyers.com", "caixaontinyent.es", "caixapopular.es",
    "bancamarch.es", "bancomediolanum.es", "deutsche-bank.es", "db.com", "eurocajarural.es", "arquia.com", "pibank.es", "pibank.com", "selfbank.es", "singularbank.es",
    "renta4.es", "renta4banco.com", "r4.com", "myinvestor.es", "traderepublic.com", "n26.com", "revolut.com", "wise.com", "bunq.com", "wizink.es", "cetelem.es",
    "cofidis.es", "targobank.es", "bankia.es", "triodos.es", "novobanco.es", "bnpparibas.es", "degiro.es", "interactivebrokers.com", "interactivebrokers.ie",
    "americanexpress.com", "bizum.es", "sipay.es", "qonto.com",
];
/// Alojamiento, servidores y registro de dominios: paneles, pagos y gráficas que las listas confunden con rastreadores.
/// Solo la web de la empresa, nunca el dominio donde cuelgan las páginas de sus clientes (ovh.net, vercel.app, netlify.app...).
const ALOJAMIENTO: &[&str] = &[
    // España.
    "nominalia.com", "arsys.es", "arsys.com", "dinahosting.com", "dondominio.com", "cdmon.com", "acens.com", "acens.es", "hostalia.com", "piensasolutions.com", "raiolanetworks.com", "raiolanetworks.es",
    "webempresa.com", "webempresa.eu", "loading.es", "profesionalhosting.com", "sered.net", "lucushost.com", "interdominios.com", "hostinet.com", "axarnet.es", "factoriadigital.com", "guebs.com",
    "swhosting.com", "clouding.io", "gigas.com", "stackscale.com", "ginernet.com", "cubenode.com", "tropicalserver.com", "entorno.es", "hostytec.com", "hostgreen.com", "comalis.com", "sync.es", "nexica.com", "tecnocratica.net", "cloudi.es", "hostingplus.es", "banahosting.com", "strato.es", "aruba.es", "dominios.es", "nic.es", "red.es",
    // Resto de Europa.
    "ovh.com", "ovh.es", "ovh.ie", "ovhcloud.com", "soyoustart.com", "kimsufi.com", "ionos.es", "ionos.com", "ionos.de", "ionos.fr", "ionos.it", "ionos.co.uk", "ionos.mx", "1and1.es", "1and1.com",
    "hetzner.com", "hetzner.cloud", "contabo.com", "strato.de", "netcup.de", "netcup.com", "netcup.eu", "scaleway.com", "online.net", "gandi.net", "infomaniak.com", "aruba.it", "arubacloud.com", "register.it",
    "one.com", "netim.com", "eurodns.com", "inwx.com", "inwx.de", "leaseweb.com", "upcloud.com", "combell.com", "transip.nl", "transip.eu", "123-reg.co.uk", "fasthosts.co.uk", "o2switch.fr", "lws.fr", "exoscale.com", "ikoula.com", "alwaysdata.com", "planethoster.com", "serverplan.com", "netsons.com", "keliweb.it", "hosteurope.de", "all-inkl.com", "world4you.com", "simply.com", "loopia.com", "home.pl", "time4vps.com", "ukfast.co.uk", "krystal.io", "20i.com", "heartinternet.uk", "names.co.uk", "amen.fr", "amen.es", "ptisp.pt", "dominios.pt", "easyname.com", "eurid.eu",
    // Resto del mundo.
    "godaddy.com", "secureserver.net", "hostinger.com", "hostinger.es", "hostinger.mx", "namecheap.com", "spaceship.com", "name.com", "namesilo.com", "porkbun.com", "dynadot.com", "enom.com", "hover.com", "tucows.com",
    "opensrs.com", "networksolutions.com", "register.com", "domain.com", "markmonitor.com", "sedo.com", "afternic.com", "dan.com", "icann.org", "iana.org", "verisign.com", "noip.com", "dynu.com",
    "siteground.com", "siteground.es", "bluehost.com", "hostgator.com", "hostgator.mx", "dreamhost.com", "a2hosting.com", "inmotionhosting.com", "greengeeks.com", "interserver.net", "liquidweb.com", "nexcess.net",
    "kinsta.com", "wpengine.com", "cloudways.com", "rackspace.com", "hostwinds.com", "hostpapa.com", "ipage.com", "donweb.com", "neolo.com", "hostgator.com.br", "locaweb.com.br", "registro.br", "nic.mx", "akky.mx", "nic.ar", "nic.cl", "webhostbox.net", "hostarmada.com", "scalahosting.com", "fastcomet.com", "chemicloud.com", "namehero.com", "knownhost.com", "mochahost.com", "ionos.ca", "websupport.eu", "flywheel.com", "getflywheel.com", "pantheon.io", "runcloud.io", "ploi.io", "forge.laravel.com", "serverpilot.io", "epik.com", "sav.com", "internetbs.net", "gname.com", "101domain.com", "uniregistry.com", "cira.ca", "nominet.uk", "denic.de", "afnic.fr", "sidn.nl", "dns.pt", "easydns.com", "dnsimple.com", "bunny.net", "fastly.com", "keycdn.com", "racknerd.com",
    "account.squarespace.com", "domains.squarespace.com", "manage.wix.com",
    // Nube.
    "aws.amazon.com", "digitalocean.com", "linode.com", "akamai.com", "vultr.com", "cloudflare.com", "azure.microsoft.com", "portal.azure.com", "cloud.oracle.com", "console.firebase.google.com",
    "cloud.ibm.com", "alibabacloud.com", "heroku.com", "vercel.com", "netlify.com", "render.com", "railway.com", "fly.io",
    // Programas de los propios paneles.
    "cpanel.net", "plesk.com", "whmcs.com", "directadmin.com", "cyberpanel.net", "hestiacp.com",
];
/// Reproductores: detectan el escudo y dejan de sonar. YouTube no está: allí se quitan los anuncios sin romperlo.
const REPRODUCTORES: &[&str] = &[
    "spotify.com", "soundcloud.com", "deezer.com", "tidal.com", "music.apple.com", "tv.apple.com", "podcasts.apple.com", "music.amazon.es", "music.amazon.com", "qobuz.com",
    "bandcamp.com", "mixcloud.com", "beatport.com", "tunein.com", "radio.net", "radio.es", "ivoox.com", "netflix.com", "primevideo.com", "disneyplus.com", "max.com",
    "hbomax.com", "movistarplus.es", "rtve.es", "atresplayer.com", "mitele.es", "mediasetinfinity.es", "filmin.es", "dazn.com", "skyshowtime.com", "rakuten.tv", "pluto.tv", "twitch.tv",
    "vimeo.com", "dailymotion.com", "crunchyroll.com", "plex.tv", "kick.com", "flixole.com", "apuntmedia.es", "3cat.cat", "tivify.tv",
];
/// Pasarelas de pago y verificación de tarjeta: libres también cuando van dentro de una tienda.
#[allow(dead_code)]
pub const PAGOS: &[&str] = &[
    "redsys.es", "sermepa.es", "paypal.com", "paypalobjects.com", "stripe.com", "stripe.network", "adyen.com", "klarna.com", "klarnacdn.net", "checkout.com",
    "braintreegateway.com", "braintree-api.com", "worldpay.com", "cardinalcommerce.com", "arcot.com", "3dsecure.io", "securesuite.net", "sequra.es", "sequrapi.com",
    "aplazame.com", "mollie.com", "addonpayments.com", "monei.com", "paycomet.com", "pay.google.com", "apple-pay-gateway.apple.com", "ceca.es", "cecabank.es",
    "sumup.com", "squareup.com", "squarecdn.com", "scalapay.com", "getalma.eu", "oney.es", "oney.io", "trustly.com", "payu.com", "payplug.com", "authorize.net",
    "2checkout.com", "ogone.com", "ingenico.com", "worldline-solutions.com", "wlp-acs.com", "getnet.es", "globalpaymentsinc.com", "realexpayments.com", "afterpay.com",
    "clearpay.co.uk", "skrill.com", "neteller.com", "payoneer.com", "paysafecard.com", "paysafe.com", "gocardless.com", "nexi.it", "universalpay.es", "shop.app",
    "netcetera.com", "gpayments.net", "rsa3dsauth.com", "visa.com", "mastercard.com", "tink.com", "plaid.com", "cofidis.es", "pagantis.com", "instanttransfer.es",
    "bizum.es", "hcaptcha.com", "recaptcha.net", "clave.gob.es",
];

fn es_de(host: &str, l: &[&str]) -> bool {
    l.iter().any(|d| host == *d || host.strip_suffix(d).is_some_and(|r| r.ends_with('.')))
}

/// Llevan protección Widevine o videollamadas: en Linux, WebKit no puede con ellas.
#[allow(dead_code)]
const PROTEGIDAS: &[&str] = &[
    "open.spotify.com", "netflix.com", "primevideo.com", "disneyplus.com", "max.com", "hbomax.com", "movistarplus.es", "dazn.com", "skyshowtime.com",
    "filmin.es", "flixole.com", "rakuten.tv", "crunchyroll.com", "tidal.com", "deezer.com", "qobuz.com", "music.apple.com", "tv.apple.com",
    "music.amazon.es", "music.amazon.com", "atresplayer.com", "mitele.es", "mediasetinfinity.es",
    // Videollamadas: WebKitGTK de Debian viene sin WebRTC.
    "meet.google.com", "teams.microsoft.com", "teams.live.com", "app.zoom.us", "meet.jit.si", "whereby.com",
];

#[allow(dead_code)]
pub fn protegida(host: &str, url: &str) -> bool {
    // Las páginas de ayuda y de cuenta se ven bien en el propio Ruster.
    let aparte = ["help.", "ayuda.", "support.", "soporte.", "press.", "jobs.", "about."].iter().any(|p| host.starts_with(p));
    !aparte && (es_de(host, PROTEGIDAS) || es_de(host, &["amazon.es", "amazon.com"]) && url.contains("/gp/video/"))
}

/// Pasarela de pago, aunque vaya dentro de otra web.
#[allow(dead_code)]
pub fn pago(host: &str) -> bool {
    es_de(host.split(':').next().unwrap_or(""), PAGOS)
}

pub fn reproductor(host: &str) -> bool {
    es_de(host.split(':').next().unwrap_or(""), REPRODUCTORES)
}

/// Banco, pago, sitio oficial, alojamiento o reproductor. `host` tal como sale de `datos::dominio`.
pub fn delicada(host: &str) -> bool {
    let h = host.split(':').next().unwrap_or("");
    // Las listas nunca están completas: esto recoge las que falten.
    let banco = h.split('.').any(|p| ["banco", "banca", "bank", "caixa", "cajarural"].iter().any(|x| p.contains(x)));
    let oficial = h.split('.').any(|p| ["ayuntamiento", "ajuntament", "ayto", "concello", "udala", "diputaci", "cabildo", "mancomunidad", "ministerio", "sedeelectronica",
        "seuelectronica", "tribunal", "notari", "registrocivil", "certificadodigital", "colegiooficial", "camaracomercio"].iter().any(|x| p.contains(x)));
    let partes: Vec<&str> = h.rsplit('.').take(2).collect();
    let gobierno = partes.iter().any(|p| ["gov", "gob", "gouv", "gv", "govt", "mil", "int", "bank"].contains(p)) && partes.len() == 2;
    let correo = h.split('.').next().is_some_and(|p| ["webmail", "roundcube", "correo", "correoweb"].contains(&p));
    let panel = h.contains('.') && h.split('.').next().is_some_and(|p| ["cpanel", "whm", "plesk"].contains(&p));
    banco || oficial || correo || gobierno || panel || es_de(h, DELICADAS) || es_de(h, ALOJAMIENTO) || es_de(h, PAGOS) || reproductor(h) || (h.ends_with(".es") || h.ends_with(".cat") || h.ends_with(".gal") || h.ends_with(".eus"))
        && ["sede.", "sedeelectronica.", "seuelectronica.", "seu.", "sede-"].iter().any(|p| h.starts_with(p))
}

#[cfg(test)]
mod pruebas {
    use super::*;

    #[test]
    fn protegidas() {
        for u in ["https://open.spotify.com/track/1", "https://www.netflix.com/browse", "https://www.amazon.es/gp/video/detail/X"] {
            assert!(protegida(u[8..].split('/').next().unwrap().trim_start_matches("www."), u), "{u}");
        }
        assert!(!protegida("help.netflix.com", "https://help.netflix.com/es") && !protegida("amazon.es", "https://www.amazon.es/dp/1") && !protegida("rtve.es", "https://www.rtve.es/play"));
    }

    #[test]
    fn delicadas() {
        for d in ["sede.dgt.gob.es", "dgt.es", "web.bbva.es", "sis.redsys.es:443", "sede.alzira.es", "alzira.sedelectronica.es", "bancosantander.es", "clientes.db.com", "aytoalicante.es", "ajuntamentdealzira.es", "who.int", "webmail.ejemplo.es", "outlook.live.com", "mail.yahoo.com", "es.mail.yahoo.com", "nuevobanco.es", "www.gov.uk", "sat.gob.mx", "irs.gov", "open.spotify.com", "mail.google.com", "analytics.google.com", "search.google.com",
            "ovhcloud.com", "manager.eu.ovhcloud.com", "nominalia.com", "controlpanel.nominalia.com", "ionos.es", "dcc.godaddy.com", "eu-west-1.console.aws.amazon.com", "dash.cloudflare.com", "cpanel.ejemplo.es", "plesk.ejemplo.com:8443"] {
            assert!(delicada(d), "{d}");
        }
        for d in ["elpais.com", "falsobbva.es", "bbva.es.malo.com", "seguros.es", "google.com", "youtube.com", "music.youtube.com", "phone.com", "vps-1.ovh.net", "tienda.vercel.app", "amazon.com", "falsonominalia.com", ""] {
            assert!(!delicada(d), "{d}");
        }
    }
}
