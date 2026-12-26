package com.yuanxrodry.ruster;

import android.content.*;
import android.database.Cursor;
import android.database.sqlite.*;
import android.net.Uri;
import java.util.*;

/** Ajustes, historial y favoritos. El proceso de incógnito solo lee ajustes y favoritos. */
final class Datos {

    static final class Web {

        final String url, titulo;
        final long t;

        Web(String u, String x, long t) {
            url = u;
            titulo = x == null || x.isEmpty() ? u : x;
            this.t = t;
        }
    }

    static final LinkedHashMap<String, String> BUSCADORES = new LinkedHashMap<>();

    static {
        BUSCADORES.put("Google", "https://www.google.com/search?q=");
        BUSCADORES.put("DuckDuckGo", "https://duckduckgo.com/?q=");
        BUSCADORES.put("Brave", "https://search.brave.com/search?q=");
        BUSCADORES.put("Bing", "https://www.bing.com/search?q=");
        BUSCADORES.put("Ecosia", "https://www.ecosia.org/search?q=");
    }

    static SharedPreferences ajustes;
    private static SQLiteDatabase base;

    static void abre(Context c) {
        ajustes = c.getSharedPreferences("ajustes", Context.MODE_PRIVATE);
        base = new SQLiteOpenHelper(c, "ruster.db", null, 1) {
            @Override
            public void onCreate(SQLiteDatabase d) {
                d.execSQL("create table historial(url text primary key, titulo text, t integer, n integer)");
                d.execSQL("create index por_t on historial(t)");
                d.execSQL("create table favoritos(url text primary key, titulo text, t integer)");
            }

            @Override
            public void onUpgrade(SQLiteDatabase d, int a, int b) {}
        }.getWritableDatabase();
    }

    static String buscador() {
        String b = ajustes.getString("buscador", "Google");
        return BUSCADORES.containsKey(b) ? b : "Google";
    }

    static String origen(String u) {
        if (u == null) return "";
        Uri x = Uri.parse(u);
        String e = x.getScheme(),
            h = x.getHost();
        if (h == null || !("http".equals(e) || "https".equals(e))) return "";
        return (
            e +
            "://" +
            h.toLowerCase(Locale.ROOT) +
            (x.getPort() > 0 && x.getPort() != ("https".equals(e) ? 443 : 80) ? ":" + x.getPort() : "")
        );
    }

    static String huesped(String u) {
        String h = u == null ? null : Uri.parse(u).getHost();
        return h == null ? "" : h.toLowerCase(Locale.ROOT).replaceFirst("^www\\.", "");
    }

    // --- historial ---
    static void visita(String url, String titulo) {
        if (Programa.privada || origen(url).isEmpty()) return;
        long t = System.currentTimeMillis();
        String x = titulo == null || titulo.isEmpty() ? url : titulo;
        base.execSQL("insert or ignore into historial values(?,?,?,0)", new Object[] { url, x, t });
        base.execSQL("update historial set titulo=?, t=?, n=n+1 where url=?", new Object[] { x, t, url });
        if (t % 50 == 0) base.execSQL(
            "delete from historial where url in (select url from historial order by t desc limit -1 offset 10000)"
        );
    }

    static void titula(String url, String titulo) {
        if (!Programa.privada && titulo != null && !titulo.isEmpty()) base.execSQL(
            "update historial set titulo=? where url=?",
            new Object[] { titulo, url }
        );
    }

    private static String con(String q) {
        return "%" + q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
    }

    static List<Web> historial(String q, long desde, int n) {
        return lee(
            "select url,titulo,t from historial where t>=? and (titulo like ? escape '\\' or url like ? escape '\\') order by t desc limit " +
                n,
            String.valueOf(desde),
            con(q),
            con(q)
        );
    }

    static void quita(String url) {
        base.execSQL("delete from historial where url=?", new Object[] { url });
    }

    static void quitaDesde(long t) {
        base.execSQL("delete from historial where t>=?", new Object[] { t });
    }

    static List<Web> frecuentes() {
        List<Web> r = new ArrayList<>();
        Set<String> ya = new HashSet<>();
        for (Web w : lee("select url,titulo,n from historial order by n desc, t desc limit 200"))
            if (r.size() < 8 && ya.add(huesped(w.url))) r.add(new Web(origen(w.url) + "/", huesped(w.url), 0));
        return r;
    }

    /** En incógnito, nunca nada. */
    static List<Web> sugerencias(String q) {
        q = q.trim();
        if (Programa.privada || q.isEmpty()) return Collections.emptyList();
        Map<String, Web> r = new LinkedHashMap<>();
        for (Web w : lee(
            "select url,titulo,t from favoritos where titulo like ? escape '\\' or url like ? escape '\\' limit 3",
            con(q),
            con(q)
        ))
            r.put(w.url, w);
        for (Web w : lee(
            "select url,titulo,t from historial where titulo like ? escape '\\' or url like ? escape '\\' order by n desc, t desc limit 6",
            con(q),
            con(q)
        ))
            if (r.size() < 6) r.putIfAbsent(w.url, w);
        return new ArrayList<>(r.values());
    }

    // --- favoritos ---
    static List<Web> favoritos() {
        return lee("select url,titulo,t from favoritos order by t");
    }

    static boolean favorito(String url) {
        return !lee("select url,titulo,t from favoritos where url=?", url).isEmpty();
    }

    static void ponFavorito(String url, String titulo, boolean si) {
        if (si) base.execSQL("insert or replace into favoritos values(?,?,?)", new Object[] {
            url,
            titulo == null ? url : titulo,
            System.currentTimeMillis(),
        });
        else base.execSQL("delete from favoritos where url=?", new Object[] { url });
    }

    private static List<Web> lee(String q, String... a) {
        List<Web> r = new ArrayList<>();
        try (Cursor c = base.rawQuery(q, a)) {
            while (c.moveToNext()) r.add(new Web(c.getString(0), c.getString(1), c.getLong(2)));
        }
        return r;
    }

    /** De lo escrito en la barra a una dirección; si no lo es, se busca. */
    static String direccion(String t) {
        t = t.trim();
        if (t.isEmpty()) return "";
        if (t.matches("(?i)^(https?|about|view-source):.*")) return t;
        if (!t.matches(".*\\s.*")) {
            if (t.matches("(?i)^(localhost|\\d{1,3}(\\.\\d{1,3}){3})(:\\d+)?([/?#].*)?$")) return "http://" + t;
            if (t.matches("^[^/?#@:]+\\.[^/?#@:.\\d][^/?#@:.]+\\.?(:\\d+)?([/?#].*)?$")) return "https://" + t;
        }
        return BUSCADORES.get(buscador()) + Uri.encode(t);
    }
}
