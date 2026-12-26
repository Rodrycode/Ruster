package com.yuanxrodry.ruster;

import android.content.Context;
import android.util.Base64;
import android.util.Log;
import android.webkit.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.*;
import java.util.regex.Pattern;
import org.json.*;

/** El escudo: el mismo motor y las mismas listas que en el ordenador. Hace lo que app/shield/shield.js. */
final class Escudo {

    private static native byte[] llama(int que, byte[] b);

    static {
        System.loadLibrary("escudo");
    }

    /** El motor guarda sus listas en el hilo que las abre: siempre se le pregunta desde este. */
    private static final ExecutorService HILO = Executors.newSingleThreadExecutor(r -> new Thread(r, "escudo"));
    private static final String NADA = "{\"fijos\":[],\"criba\":[],\"genericas\":false}";
    private static final Pattern BUSCADOR = Pattern.compile(
        "(?i)^https?://((www\\.)?google(\\.[a-z]{2,3}){1,2}/(search|webhp|[?#]|$)|((www|cn)\\.)?bing\\.com/|((www|html|lite|noai|safe)\\.)?duckduckgo\\.com/|search\\.brave\\.com/|(www\\.)?ecosia\\.org/|([a-z-]+\\.)?search\\.(yahoo|aol)\\.com/|(www\\.)?(startpage|qwant|ask|swisscows)\\.com/).*"
    );
    private static final Map<String, Boolean> delicadas = new ConcurrentHashMap<>();
    /** En incógnito, lo que se cambia dura lo que la ventana. */
    private static final Map<String, Boolean> deMomento = new ConcurrentHashMap<>();
    static volatile boolean listo;

    static File bajadas(Context c) {
        return new File(c.getFilesDir(), "escudo.motor");
    }

    static void arranca(Context c) {
        HILO.submit(() -> {
            try {
                llama(2, todo(c.getAssets().open("recursos.json")));
                File f = bajadas(c);
                boolean suyas =
                    f.exists() &&
                    f.lastModified() > c.getPackageManager().getPackageInfo(c.getPackageName(), 0).lastUpdateTime;
                listo =
                    (suyas && si(1, todo(new FileInputStream(f)))) || si(1, todo(c.getAssets().open("escudo.motor")));
            } catch (Throwable e) {
                Log.e("Ruster", "El escudo no ha arrancado", e);
            }
        });
    }

    /** Pone listas recién hechas, si se abren bien. */
    static boolean cambia(byte[] motor) {
        return espera(HILO.submit(() -> si(1, motor)), 60000, false);
    }

    /** No toca las listas en uso, así que puede ir en cualquier hilo. */
    static byte[] construye(byte[] listas) {
        return llama(0, listas);
    }

    /** Prueba unas listas antes de darlas por buenas: en su propio hilo, que se queda con ellas y se acaba. */
    static boolean prueba(Context c, byte[] motor) {
        ExecutorService h = Executors.newSingleThreadExecutor();
        try {
            return espera(
                h.submit(
                    () ->
                        si(1, motor) &&
                        !que(
                            "https://securepubads.g.doubleclick.net/tag/js/gpt.js",
                            "https://www.marca.com/",
                            "script"
                        ).isEmpty() &&
                        que("https://www.marca.com/app.js", "https://www.marca.com/", "script").isEmpty()
                ),
                60000,
                false
            );
        } finally {
            h.shutdown();
        }
    }

    private static boolean si(int que, byte[] b) {
        byte[] r = llama(que, b);
        return r.length > 0 && r[0] == 1;
    }

    private static String que(String url, String pagina, String tipo) {
        return new String(
            llama(3, (url + "\0" + pagina + "\0" + tipo).getBytes(StandardCharsets.UTF_8)),
            StandardCharsets.UTF_8
        );
    }

    private static <T> T espera(Future<T> f, long ms, T si) {
        try {
            return f.get(ms, TimeUnit.MILLISECONDS);
        } catch (Exception e) {
            Log.w("Ruster", "Escudo: " + e);
            return si;
        }
    }

    static byte[] todo(InputStream i) throws IOException {
        try (InputStream e = i; ByteArrayOutputStream s = new ByteArrayOutputStream(Math.max(8192, e.available()))) {
            byte[] b = new byte[65536];
            for (int n; (n = e.read(b)) > 0; ) s.write(b, 0, n);
            return s.toByteArray();
        }
    }

    /** Bancos, pagos y sitios oficiales empiezan con el escudo apagado. */
    static boolean delicada(String url) {
        String h = Datos.huesped(url);
        Boolean d = delicadas.get(h);
        if (d == null) {
            d = espera(HILO.submit(() -> si(5, h.getBytes(StandardCharsets.UTF_8))), 10000, false);
            if (listo) delicadas.put(h, d);
        }
        return d;
    }

    static boolean encendido(String url) {
        String o = Datos.origen(url);
        if (o.isEmpty()) return false;
        Boolean m = deMomento.get(o);
        if (m != null) return m;
        return Datos.ajustes.contains("escudo " + o) ? Datos.ajustes.getBoolean("escudo " + o, true) : !delicada(url);
    }

    static void cambiaWeb(String url) {
        String o = Datos.origen(url);
        if (o.isEmpty()) return;
        boolean v = !encendido(url);
        if (Programa.privada) deMomento.put(o, v);
        else if (v == !delicada(url)) Datos.ajustes
            .edit()
            .remove("escudo " + o)
            .apply();
        else Datos.ajustes
            .edit()
            .putBoolean("escudo " + o, v)
            .apply();
    }

    /** Android no dice qué clase de archivo se pide: se deduce de lo que acepta y de cómo se llama. */
    private static String[] tipos(WebResourceRequest r) {
        String a = "",
            d = "";
        for (Map.Entry<String, String> h : r.getRequestHeaders().entrySet()) {
            if ("accept".equalsIgnoreCase(h.getKey())) a = h.getValue();
            if ("sec-fetch-dest".equalsIgnoreCase(h.getKey())) d = h.getValue();
        }
        String c = r.getUrl().getPath();
        c = c == null ? "" : c.toLowerCase(Locale.ROOT);
        switch (d) {
            case "script":
                return new String[] { "script" };
            case "image":
                return new String[] { "image" };
            case "style":
                return new String[] { "stylesheet" };
            case "iframe":
                return new String[] { "subdocument" };
            case "font":
                return new String[] { "font" };
            case "video":
            case "audio":
                return new String[] { "media" };
            case "empty":
                return new String[] { "xmlhttprequest" };
        }
        if (a.startsWith("text/html")) return new String[] { "subdocument" };
        if (a.startsWith("text/css")) return new String[] { "stylesheet" };
        if (a.startsWith("image/")) return new String[] { "image" };
        if (c.endsWith(".js") || c.endsWith(".mjs")) return new String[] { "script" };
        if (c.matches(".*\\.(woff2?|ttf|otf)$")) return new String[] { "font" };
        if (c.matches(".*\\.(mp4|webm|m4s|mp3|m4a|ts|m3u8|ogg)$")) return new String[] { "media" };
        if (c.matches(".*\\.(png|jpe?g|gif|webp|svg|avif|ico)$")) return new String[] { "image" };
        return new String[] { "xmlhttprequest", "script" };
    }

    /** Nada, si pasa; si no, lo que se entrega en su lugar. */
    static WebResourceResponse decide(WebResourceRequest r, String pagina) {
        String u = r.getUrl().toString();
        if (!u.startsWith("http") || pagina == null || !encendido(pagina)) return null;
        String q = espera(
            HILO.submit(() -> {
                for (String t : tipos(r)) {
                    String x = que(u, pagina, t);
                    if (!x.isEmpty()) return x;
                }
                return "";
            }),
            8000,
            ""
        );
        if (q.isEmpty()) return null;
        Map<String, String> h = new HashMap<>();
        String o = "";
        for (Map.Entry<String, String> e : r.getRequestHeaders().entrySet())
            if ("origin".equalsIgnoreCase(e.getKey())) o = e.getValue();
        h.put("Access-Control-Allow-Origin", o.isEmpty() ? "*" : o);
        if (!o.isEmpty()) h.put("Access-Control-Allow-Credentials", "true");
        h.put("Cache-Control", "no-store");
        int c = q.indexOf(',');
        if (q.startsWith("data:") && c > 0) try {
            String m = q.substring(5, c);
            boolean b = m.endsWith(";base64");
            if (b) m = m.substring(0, m.length() - 7);
            byte[] d = b
                ? Base64.decode(q.substring(c + 1), Base64.DEFAULT)
                : android.net.Uri.decode(q.substring(c + 1)).getBytes(StandardCharsets.UTF_8);
            return new WebResourceResponse(m.split(";")[0], "utf-8", 200, "OK", h, new ByteArrayInputStream(d));
        } catch (IllegalArgumentException e) {
            /* se corta sin más */
        }
        return new WebResourceResponse("text/plain", "utf-8", 403, "Blocked", h, new ByteArrayInputStream(new byte[0]));
    }

    /** Lo que pregunta visual.js: qué huecos se esconden. Los buscadores llevan sus anuncios dentro y ahí se quita el bloque entero. */
    static String visual(String pregunta, String pagina, String marco) {
        if (!encendido(pagina)) return NADA;
        try {
            JSONObject p = new JSONObject(pregunta).put("u", marco);
            if ("guion".equals(p.optString("t"))) return NADA;
            String s = espera(
                HILO.submit(() ->
                    new String(llama(4, p.toString().getBytes(StandardCharsets.UTF_8)), StandardCharsets.UTF_8)
                ),
                8000,
                NADA
            );
            if (!BUSCADOR.matcher(pagina).matches()) return s;
            return new JSONObject(s).put("entera", true).toString();
        } catch (JSONException e) {
            return NADA;
        }
    }

    /** Los retoques de las listas para una web. YouTube lleva el suyo. */
    static String guion(String pagina, String marco) {
        if (!encendido(pagina) || Datos.huesped(marco).matches("(.+\\.)?youtube(-nocookie)?\\.com")) return "";
        try {
            String p = new JSONObject().put("t", "guion").put("u", marco).toString();
            return espera(
                HILO.submit(() -> new String(llama(4, p.getBytes(StandardCharsets.UTF_8)), StandardCharsets.UTF_8)),
                8000,
                ""
            );
        } catch (JSONException e) {
            return "";
        }
    }
}
