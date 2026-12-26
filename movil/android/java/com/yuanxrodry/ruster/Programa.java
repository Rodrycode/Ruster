package com.yuanxrodry.ruster;

import android.app.Application;
import android.os.Build;
import android.webkit.WebView;
import java.io.File;

/** Lo primero que arranca, en cada uno de los dos procesos: el normal y el de incógnito. */
public class Programa extends Application {

    static boolean privada;

    @Override
    public void onCreate() {
        super.onCreate();
        privada = proceso().endsWith(":privada");
        if (privada && Build.VERSION.SDK_INT >= 28) {
            // Lo que quedara de la vez anterior, si no dio tiempo a borrarlo.
            borra(new File(getDataDir(), "app_webview_privada"));
            WebView.setDataDirectorySuffix("privada");
        }
        Datos.abre(this);
        Escudo.arranca(this);
        if (!privada) Listas.programa(this);
    }

    private static String proceso() {
        if (Build.VERSION.SDK_INT >= 28) return getProcessName();
        try (java.io.BufferedReader r = new java.io.BufferedReader(new java.io.FileReader("/proc/self/cmdline"))) {
            return r.readLine().trim();
        } catch (Exception e) {
            return "";
        }
    }

    static void borra(File f) {
        File[] l = f.listFiles();
        if (l != null) for (File x : l) borra(x);
        f.delete();
    }
}
