package com.yuanxrodry.ruster;

import android.app.job.*;
import android.content.*;
import android.util.Log;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.*;
import org.json.*;

/** Las listas al día, como app/shield/lists.js: el catálogo de Brave dice cuáles. Una vez al día, con wifi y cargando. */
public class Listas extends JobService {

    private static final String RAIZ = "https://raw.githubusercontent.com/",
        UBO = RAIZ + "uBlockOrigin/uAssets/master/filters/",
        BRAVE = RAIZ + "brave/adblock-lists/master/",
        CATALOGO = RAIZ + "brave/adblock-resources/master/filter_lists/list_catalog.json";
    private static final ExecutorService UNA = Executors.newSingleThreadExecutor();

    static void programa(Context c) {
        JobScheduler j = c.getSystemService(JobScheduler.class);
        if (j == null || j.getPendingJob(1) != null) return;
        j.schedule(
            new JobInfo.Builder(1, new ComponentName(c, Listas.class))
                .setPeriodic(24L * 3600 * 1000)
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_UNMETERED)
                .setRequiresCharging(true)
                .setPersisted(true)
                .build()
        );
    }

    @Override
    public boolean onStartJob(JobParameters p) {
        UNA.submit(() -> {
            boolean bien = false;
            try {
                actualiza(this);
                bien = true;
            } catch (Throwable e) {
                Log.e("Ruster", "Listas", e);
            }
            jobFinished(p, !bien);
        });
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters p) {
        return true;
    }

    interface Fin {
        void di(String mal);
    }

    static void ahora(Context c, Fin f) {
        UNA.submit(() -> {
            String m = null;
            try {
                actualiza(c.getApplicationContext());
            } catch (Throwable e) {
                m = String.valueOf(e.getMessage());
                Log.e("Ruster", "Listas", e);
            }
            f.di(m);
        });
    }

    private static byte[] trae(String u) throws IOException {
        HttpURLConnection h = (HttpURLConnection) new URL(u).openConnection();
        h.setConnectTimeout(20000);
        h.setReadTimeout(60000);
        try {
            if (h.getResponseCode() != 200) throw new IOException("respuesta " + h.getResponseCode());
            return Escudo.todo(h.getInputStream());
        } finally {
            h.disconnect();
        }
    }

    /** Pares de clase y dirección. g: lo de terceros; p: también lo que la web carga de sí misma; d: solo excepciones. */
    private static List<String[]> elige() {
        List<String[]> l = new ArrayList<>();
        try {
            JSONArray c = new JSONArray(new String(trae(CATALOGO), StandardCharsets.UTF_8));
            Map<String, String> m = new LinkedHashMap<>();
            for (int i = 0; i < c.length(); i++) {
                JSONObject x = c.getJSONObject(i);
                JSONArray p = x.optJSONArray("platforms"),
                    g = x.optJSONArray("langs"),
                    s = x.optJSONArray("sources");
                if (
                    (p != null && p.length() > 0 && !p.toString().contains("\"ANDROID\"")) ||
                    (!x.optBoolean("default_enabled") && (g == null || !g.toString().contains("\"es\""))) ||
                    s == null
                ) continue;
                for (int k = 0; k < s.length(); k++) {
                    JSONObject y = s.getJSONObject(k);
                    String u = y.optString("url"),
                        f = y.optString("format", "Standard");
                    // La de «rechazo todo» lleva a muros de «paga o acepta»: fuera, igual que en el ordenador.
                    if (
                        !u.startsWith("https://") ||
                        (!f.isEmpty() && !f.equals("Standard")) ||
                        u.endsWith("/brave-elc-resources.txt")
                    ) continue;
                    m.put(
                        u,
                        u.endsWith("/uAssets/master/filters/unbreak.txt")
                            ? "d"
                            : x.optBoolean("first_party_protections")
                              ? "g"
                              : "p"
                    );
                }
            }
            int n = 0;
            for (Map.Entry<String, String> e : m.entrySet()) {
                l.add(new String[] { e.getValue(), e.getKey() });
                if (e.getKey().matches(".*/(easylist|easyprivacy)\\.txt$")) n++;
            }
            if (n >= 2 && l.size() <= 80) return l;
        } catch (Exception e) {
            Log.w("Ruster", "Catálogo: " + e);
        }
        l.clear();
        for (String u : new String[] {
            "https://easylist.to/easylist/easylist.txt",
            "https://easylist.to/easylist/easyprivacy.txt",
            "https://easylist-downloads.adblockplus.org/easylistspanish.txt",
        })
            l.add(new String[] { "g", u });
        for (String n : new String[] {
            "filters",
            "filters-2024",
            "filters-2025",
            "filters-2026",
            "filters-general",
            "privacy",
            "badware",
            "quick-fixes",
        })
            l.add(new String[] { "g", UBO + n + ".txt" });
        for (String n : new String[] { "brave-lists/brave-specific.txt", "brave-unbreak.txt" })
            l.add(new String[] { "g", BRAVE + n });
        for (String n : new String[] { "brave-firstparty.txt", "brave-firstparty-regional.txt" })
            l.add(new String[] { "p", BRAVE + "brave-lists/" + n });
        l.add(new String[] { "d", UBO + "unbreak.txt" });
        return l;
    }

    /** Los retoques con más poder solo valen en las listas de uBlock, y los «brave-», en las de Brave. */
    private static String deFiar(String u, String t) {
        boolean b = u.startsWith(RAIZ + "brave/"),
            o = u.startsWith(RAIZ + "uBlockOrigin/");
        if (b || !t.contains("+js(")) return t;
        StringBuilder s = new StringBuilder(t.length());
        for (String l : t.split("\n"))
            if (
                !l.contains("+js(") ||
                (!l.matches(".*\\+js\\(\\s*brave-.*") && (o || !l.matches(".*\\+js\\(\\s*trusted-.*")))
            ) s.append(l).append('\n');
        return s.toString();
    }

    private static void actualiza(Context c) throws Exception {
        List<String[]> l = elige();
        ByteArrayOutputStream s = new ByteArrayOutputStream(1 << 24);
        MessageDigest h = MessageDigest.getInstance("SHA-256");
        int n = 0;
        for (String[] x : l) {
            String t;
            try {
                t = new String(trae(x[1]), StandardCharsets.UTF_8);
                if (t.length() < 10 || t.trim().startsWith("<")) throw new IOException("no es una lista");
            } catch (IOException e) {
                if (x[1].matches(".*/(easylist|easyprivacy)\\.txt$")) throw e;
                continue;
            }
            byte[] b = (x[0] + deFiar(x[1], t).replace("\0", "")).getBytes(StandardCharsets.UTF_8);
            if (s.size() > 0) s.write(0);
            s.write(b);
            h.update(b);
            n++;
        }
        String q = Arrays.toString(h.digest());
        SharedPreferences a = Datos.ajustes;
        File f = Escudo.bajadas(c);
        if (!f.exists() || !q.equals(a.getString("listasHuella", ""))) {
            byte[] m = Escudo.construye(s.toByteArray());
            s = null;
            if (!Escudo.prueba(c, m)) throw new IOException("las listas no han salido bien");
            File t = new File(f.getPath() + ".tmp");
            try (FileOutputStream o = new FileOutputStream(t)) {
                o.write(m);
            }
            if (!t.renameTo(f)) throw new IOException("no se han podido guardar");
            Escudo.cambia(m);
        }
        a.edit()
            .putString("listasHuella", q)
            .putLong("listasMirado", System.currentTimeMillis())
            .putInt("listasCuantas", n)
            .apply();
    }
}
