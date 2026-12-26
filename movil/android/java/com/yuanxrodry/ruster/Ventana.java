package com.yuanxrodry.ruster;

import android.Manifest;
import android.app.*;
import android.app.role.RoleManager;
import android.content.*;
import android.content.pm.PackageManager;
import android.content.res.ColorStateList;
import android.content.res.Configuration;
import android.graphics.*;
import android.graphics.drawable.*;
import android.net.Uri;
import android.net.http.SslError;
import android.os.*;
import android.text.*;
import android.util.Log;
import android.view.*;
import android.view.inputmethod.*;
import android.webkit.*;
import android.widget.*;
import androidx.webkit.*;
import java.nio.charset.StandardCharsets;
import java.text.DateFormat;
import java.util.*;
import java.util.concurrent.atomic.AtomicInteger;

/** La ventana del navegador: barra, pestañas, inicio y menús. La normal y la de incógnito son la misma, cada una en su proceso. */
public class Ventana extends Activity {

    static final int ARCHIVO = 1,
        PERMISOS = 2,
        PREDETERMINADO = 3;
    final List<Pestana> pestanas = new ArrayList<>();
    final ArrayDeque<String> cerradas = new ArrayDeque<>();
    Pestana actual;
    int fondo, barra, campo, texto, suave, acento, raya;
    LinearLayout todo, tira;
    FrameLayout hueco;
    EditText dir;
    ImageButton escudo;
    TextView cuenta, numero;
    ProgressBar avance;
    ListView sugiere;
    ScrollView inicio;
    List<Datos.Web> ofrece = new ArrayList<>();
    View completa;
    WebChromeClient.CustomViewCallback alSalir;
    ValueCallback<Uri[]> alElegir;
    Runnable alPermitir, alNegar;
    static String visualJs, youtubeJs, comunJs, agente;

    boolean priv() {
        return Programa.privada;
    }

    int dp(float x) {
        return Math.round(x * getResources().getDisplayMetrics().density);
    }

    // --- una pestaña ---
    final class Pestana {

        WebView w;
        volatile String url = "",
            pagina = "";
        String titulo = "";
        Bitmap icono;
        boolean escritorio;
        final AtomicInteger quitados = new AtomicInteger();
        int va = 100;
        /** Los guiones de las listas ya puestos, por web: tienen que estar antes de que la página empiece. */
        final Map<String, ScriptHandler> guiones = new HashMap<>();
        ScriptHandler visual, youtube;

        /** Lo que visual.js pregunta desde la página. Solo contesta qué huecos se esconden. */
        final class Puente {

            @JavascriptInterface
            public String pide(String marco, String pregunta) {
                return pagina.isEmpty() || !Datos.origen(marco).startsWith("http")
                    ? "{\"fijos\":[],\"criba\":[],\"genericas\":false}"
                    : Escudo.visual(pregunta, pagina, marco);
            }
        }

        WebView monta() {
            if (w != null) return w;
            w = new WebView(Ventana.this);
            WebSettings s = w.getSettings();
            s.setJavaScriptEnabled(true);
            s.setDomStorageEnabled(true);
            s.setSupportMultipleWindows(true);
            s.setJavaScriptCanOpenWindowsAutomatically(false);
            s.setBuiltInZoomControls(true);
            s.setDisplayZoomControls(false);
            s.setLoadWithOverviewMode(true);
            s.setUseWideViewPort(true);
            s.setMediaPlaybackRequiresUserGesture(true);
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
            s.setAllowFileAccess(false);
            s.setAllowContentAccess(false);
            s.setGeolocationEnabled(true);
            identidad();
            CookieManager.getInstance().setAcceptThirdPartyCookies(w, true);
            w.setBackgroundColor(Color.WHITE);
            if (
                WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)
            ) WebSettingsCompat.setAlgorithmicDarkeningAllowed(s, false);
            if (
                WebViewFeature.isFeatureSupported(WebViewFeature.REQUESTED_WITH_HEADER_ALLOW_LIST)
            ) WebSettingsCompat.setRequestedWithHeaderOriginAllowList(s, Collections.emptySet());
            w.addJavascriptInterface(new Puente(), "rusterPuente");
            if (WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) {
                WebViewCompat.addDocumentStartJavaScript(w, comunJs, Collections.singleton("*"));
                visual = WebViewCompat.addDocumentStartJavaScript(w, visualJs, Collections.singleton("*"));
            }
            w.setWebViewClient(new Cliente(this));
            w.setWebChromeClient(new Cromo(this));
            w.setDownloadListener((u, a, d, m, n) -> baja(u, a, d, m));
            w.setOnLongClickListener(v -> menuEnlace(this));
            return w;
        }

        void identidad() {
            WebSettings s = w.getSettings();
            String a = escritorio
                ? agente.replaceFirst("\\(Linux; Android[^)]*\\)", "(X11; Linux x86_64)").replace(" Mobile ", " ")
                : agente;
            s.setUserAgentString(a);
            if (!WebViewFeature.isFeatureSupported(WebViewFeature.USER_AGENT_METADATA)) return;
            try {
                java.util.regex.Matcher m = java.util.regex.Pattern.compile("Chrome/((\\d+)[\\d.]*)").matcher(a);
                if (!m.find()) return;
                List<UserAgentMetadata.BrandVersion> l = new ArrayList<>();
                for (String n : new String[] { "Chromium", "Google Chrome" })
                    l.add(
                        new UserAgentMetadata.BrandVersion.Builder()
                            .setBrand(n)
                            .setMajorVersion(m.group(2))
                            .setFullVersion(m.group(1))
                            .build()
                    );
                l.add(
                    new UserAgentMetadata.BrandVersion.Builder()
                        .setBrand("Not:A-Brand")
                        .setMajorVersion("8")
                        .setFullVersion("8.0.0.0")
                        .build()
                );
                WebSettingsCompat.setUserAgentMetadata(
                    s,
                    new UserAgentMetadata.Builder(WebSettingsCompat.getUserAgentMetadata(s))
                        .setBrandVersionList(l)
                        .setFullVersion(m.group(1))
                        .setMobile(!escritorio)
                        .setPlatform(escritorio ? "Linux" : "Android")
                        .build()
                );
            } catch (RuntimeException e) {
                Log.w("Ruster", "Identidad: " + e);
            }
        }

        /** Pone los guiones de esa web antes de que cargue. Se llama desde el hilo de la red, que espera a que estén. */
        void prepara(String marco) {
            String o = Datos.origen(marco);
            if (o.isEmpty() || !WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) return;
            boolean yt = Datos.huesped(marco).matches("(.+\\.)?youtube(-nocookie)?\\.com");
            String g = yt ? (Escudo.encendido(pagina) ? youtubeJs : "") : Escudo.guion(pagina, marco);
            synchronized (guiones) {
                if (guiones.containsKey(o) == !g.isEmpty()) return;
            }
            java.util.concurrent.CountDownLatch c = new java.util.concurrent.CountDownLatch(1);
            runOnUiThread(() -> {
                try {
                    synchronized (guiones) {
                        ScriptHandler v = guiones.remove(o);
                        if (v != null) v.remove();
                        if (!g.isEmpty() && w != null) guiones.put(
                            o,
                            WebViewCompat.addDocumentStartJavaScript(w, g, Collections.singleton(o))
                        );
                    }
                } catch (RuntimeException e) {
                    Log.w("Ruster", "Guion: " + e);
                } finally {
                    c.countDown();
                }
            });
            try {
                c.await(1500, java.util.concurrent.TimeUnit.MILLISECONDS);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }

        void carga(String u) {
            if (u.isEmpty()) return;
            url = u;
            pagina = u;
            titulo = "";
            icono = null;
            monta();
            if (this == actual) enseña();
            w.loadUrl(u);
        }

        void destruye() {
            if (w == null) return;
            hueco.removeView(w);
            w.stopLoading();
            w.destroy();
            w = null;
            guiones.clear();
        }
    }

    // --- lo que hace cada página ---
    final class Cliente extends WebViewClient {

        final Pestana p;

        Cliente(Pestana p) {
            this.p = p;
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            String u = r.getUrl().toString();
            if (r.isForMainFrame()) {
                if (u.startsWith("http")) {
                    p.pagina = u;
                    p.quitados.set(0);
                    p.prepara(u);
                }
                return null;
            }
            WebResourceResponse x = Escudo.decide(r, p.pagina);
            if (x != null) {
                if (p.quitados.incrementAndGet() < 1000) runOnUiThread(Ventana.this::pintaEscudo);
                return x;
            }
            for (Map.Entry<String, String> h : r.getRequestHeaders().entrySet())
                if ("accept".equalsIgnoreCase(h.getKey()) && h.getValue().startsWith("text/html")) {
                    p.prepara(u);
                    break;
                }
            return null;
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            String u = r.getUrl().toString();
            if (u.matches("(?i)^(https?|about|data|blob|javascript):.*")) return false;
            if (r.isForMainFrame() && (r.hasGesture() || r.isRedirect())) fuera(u);
            return true;
        }

        @Override
        public void onPageStarted(WebView v, String u, Bitmap f) {
            p.url = u;
            p.pagina = u;
            p.icono = null;
            pinta();
        }

        @Override
        public void doUpdateVisitedHistory(WebView v, String u, boolean otra) {
            p.url = u;
            if (!otra) Datos.visita(u, v.getTitle());
            pinta();
        }

        @Override
        public void onPageFinished(WebView v, String u) {
            p.va = 100;
            Datos.titula(u, v.getTitle());
            pinta();
        }

        @Override
        public void onReceivedSslError(WebView v, SslErrorHandler h, SslError e) {
            h.cancel();
            if (e.getUrl() == null || !Datos.origen(e.getUrl()).equals(Datos.origen(p.pagina))) return;
            avisa("La conexión con " + Datos.huesped(e.getUrl()) + " no es segura: su certificado no vale");
        }

        @Override
        public void onReceivedHttpAuthRequest(WebView v, HttpAuthHandler h, String host, String zona) {
            LinearLayout c = columna();
            c.setPadding(dp(24), dp(8), dp(24), 0);
            EditText a = linea("Usuario", false),
                b = linea("Contraseña", true);
            c.addView(a);
            c.addView(b);
            new AlertDialog.Builder(Ventana.this)
                .setTitle(host + " pide entrar")
                .setView(c)
                .setPositiveButton("Entrar", (d, i) -> h.proceed(a.getText().toString(), b.getText().toString()))
                .setNegativeButton("Cancelar", (d, i) -> h.cancel())
                .setOnCancelListener(d -> h.cancel())
                .show();
        }

        /** Si la página se queda sin memoria, se cierra ella y no Ruster. */
        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            String u = p.url;
            for (Pestana x : pestanas)
                if (x.w != null) {
                    x.destruye();
                }
            if (p == actual) {
                avisa("La página se ha cerrado por falta de memoria");
                p.carga(u);
            }
            enseña();
            return true;
        }
    }

    final class Cromo extends WebChromeClient {

        final Pestana p;

        Cromo(Pestana p) {
            this.p = p;
        }

        @Override
        public void onProgressChanged(WebView v, int n) {
            p.va = n;
            if (p == actual) {
                avance.setProgress(n);
                avance.setVisibility(n < 100 ? View.VISIBLE : View.INVISIBLE);
            }
        }

        @Override
        public void onReceivedTitle(WebView v, String t) {
            p.titulo = t;
            Datos.titula(v.getUrl(), t);
        }

        @Override
        public void onReceivedIcon(WebView v, Bitmap b) {
            p.icono = b;
        }

        @Override
        public boolean onCreateWindow(WebView v, boolean dialogo, boolean gesto, Message m) {
            if (!gesto) return false;
            Pestana n = new Pestana();
            pestanas.add(pestanas.indexOf(p) + 1, n);
            n.monta();
            ((WebView.WebViewTransport) m.obj).setWebView(n.w);
            m.sendToTarget();
            elige(n);
            return true;
        }

        @Override
        public void onCloseWindow(WebView v) {
            if (pestanas.contains(p)) cierra(p);
        }

        @Override
        public void onShowCustomView(View v, CustomViewCallback c) {
            if (completa != null) {
                c.onCustomViewHidden();
                return;
            }
            completa = v;
            alSalir = c;
            ((FrameLayout) getWindow().getDecorView()).addView(v, new FrameLayout.LayoutParams(-1, -1));
            v.setBackgroundColor(Color.BLACK);
            entera(true);
        }

        @Override
        public void onHideCustomView() {
            if (completa == null) return;
            ((FrameLayout) getWindow().getDecorView()).removeView(completa);
            completa = null;
            if (alSalir != null) alSalir.onCustomViewHidden();
            alSalir = null;
            entera(false);
        }

        @Override
        public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> c, FileChooserParams f) {
            if (alElegir != null) alElegir.onReceiveValue(null);
            alElegir = c;
            try {
                Intent i = f.createIntent();
                if (f.getMode() == FileChooserParams.MODE_OPEN_MULTIPLE) i.putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true);
                startActivityForResult(i, ARCHIVO);
                return true;
            } catch (ActivityNotFoundException e) {
                alElegir = null;
                return false;
            }
        }

        @Override
        public void onPermissionRequest(PermissionRequest r) {
            List<String> quiere = new ArrayList<>(),
                pide = new ArrayList<>();
            String que = "";
            for (String x : r.getResources()) {
                if (x.equals(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) {
                    quiere.add(x);
                    pide.add(Manifest.permission.CAMERA);
                    que += (que.isEmpty() ? "" : " y ") + "la cámara";
                }
                if (x.equals(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) {
                    quiere.add(x);
                    pide.add(Manifest.permission.RECORD_AUDIO);
                    que += (que.isEmpty() ? "" : " y ") + "el micrófono";
                }
                if (x.equals(PermissionRequest.RESOURCE_PROTECTED_MEDIA_ID)) quiere.add(x);
            }
            if (quiere.isEmpty()) {
                r.deny();
                return;
            }
            Runnable si = () -> r.grant(quiere.toArray(new String[0]));
            if (pide.isEmpty()) {
                si.run();
                return;
            }
            pregunta(
                Datos.huesped(r.getOrigin().toString()) + " quiere usar " + que,
                () -> permite(pide, si, r::deny),
                r::deny
            );
        }

        @Override
        public void onGeolocationPermissionsShowPrompt(String o, GeolocationPermissions.Callback c) {
            pregunta(
                Datos.huesped(o) + " quiere saber dónde estás",
                () ->
                    permite(
                        Arrays.asList(
                            Manifest.permission.ACCESS_COARSE_LOCATION,
                            Manifest.permission.ACCESS_FINE_LOCATION
                        ),
                        () -> c.invoke(o, true, false),
                        () -> c.invoke(o, false, false)
                    ),
                () -> c.invoke(o, false, false)
            );
        }
    }

    // --- arranque ---
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        colores();
        if (
            priv() && (getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) == 0
        ) getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        if (agente == null) {
            agente = WebSettings.getDefaultUserAgent(this).replace("; wv)", ")").replaceFirst(" Version/[\\d.]+", "");
            lee();
        }
        monta();
        alServicio();
        if (!priv()) for (String u : Datos.ajustes.getString("sesion", "").split("\n"))
            if (!u.isEmpty()) {
                Pestana p = new Pestana();
                p.url = u;
                pestanas.add(p);
            }
        String u = pedida(getIntent());
        if (!u.isEmpty()) nueva(u);
        else if (pestanas.isEmpty() || priv()) nueva("");
        else elige(pestanas.get(Math.max(0, Math.min(Datos.ajustes.getInt("cual", 0), pestanas.size() - 1))));
    }

    @Override
    protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        String u = pedida(i);
        if (!u.isEmpty()) nueva(u);
    }

    static String pedida(Intent i) {
        if (i == null) return "";
        if (Intent.ACTION_VIEW.equals(i.getAction()) || i.getAction() == null) return i.getDataString() != null &&
            i.getDataString().startsWith("http")
            ? i.getDataString()
            : "";
        String t = Intent.ACTION_SEND.equals(i.getAction())
            ? i.getStringExtra(Intent.EXTRA_TEXT)
            : Intent.ACTION_WEB_SEARCH.equals(i.getAction())
              ? i.getStringExtra(SearchManager.QUERY)
              : null;
        if (t == null) return "";
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("https?://\\S+").matcher(t);
        return m.find() ? m.group() : Datos.direccion(t);
    }

    void lee() {
        try {
            comunJs = asset("comun.js");
            visualJs = asset("visual.js");
            youtubeJs = asset("youtube.js");
        } catch (java.io.IOException e) {
            throw new IllegalStateException(e);
        }
    }

    String asset(String n) throws java.io.IOException {
        return new String(Escudo.todo(getAssets().open(n)), StandardCharsets.UTF_8);
    }

    /** Lo que las webs piden en segundo plano también pasa por el escudo. */
    void alServicio() {
        ServiceWorkerController.getInstance().setServiceWorkerClient(
            new ServiceWorkerClient() {
                @Override
                public WebResourceResponse shouldInterceptRequest(WebResourceRequest r) {
                    String o = "";
                    for (Map.Entry<String, String> h : r.getRequestHeaders().entrySet())
                        if ("referer".equalsIgnoreCase(h.getKey())) o = h.getValue();
                    return o.isEmpty() ? null : Escudo.decide(r, o);
                }
            }
        );
    }

    void colores() {
        if (priv()) {
            fondo = 0xff17131f;
            barra = 0xff211b2c;
            campo = 0xff352d49;
            texto = 0xffece8f5;
            suave = 0xffb3aac6;
            acento = 0xffb79bff;
            raya = 0xff463b5e;
            return;
        }
        fondo = getColor(R.color.fondo);
        barra = getColor(R.color.barra);
        campo = getColor(R.color.campo);
        texto = getColor(R.color.texto);
        suave = getColor(R.color.suave);
        acento = getColor(R.color.acento);
        raya = getColor(R.color.raya);
    }

    @Override
    public void onConfigurationChanged(Configuration c) {
        super.onConfigurationChanged(c);
        if (inicio.getVisibility() == View.VISIBLE) pintaInicio();
    }

    // --- piezas de la interfaz ---
    LinearLayout columna() {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        return l;
    }

    LinearLayout fila() {
        LinearLayout l = new LinearLayout(this);
        l.setGravity(Gravity.CENTER_VERTICAL);
        return l;
    }

    TextView letra(String t, float sp, int color) {
        TextView v = new TextView(this);
        v.setText(t);
        v.setTextSize(sp);
        v.setTextColor(color);
        return v;
    }

    EditText linea(String pista, boolean clave) {
        EditText e = new EditText(this);
        e.setHint(pista);
        e.setSingleLine();
        e.setInputType(
            clave
                ? InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD
                : InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
        );
        return e;
    }

    GradientDrawable pildora(int color, float r) {
        GradientDrawable g = new GradientDrawable();
        g.setColor(color);
        g.setCornerRadius(dp(r));
        return g;
    }

    RippleDrawable onda(Drawable f, float r) {
        return new RippleDrawable(ColorStateList.valueOf((suave & 0xffffff) | 0x33000000), f, pildora(Color.WHITE, r));
    }

    ImageButton boton(int dibujo, String que, View.OnClickListener f) {
        ImageButton b = new ImageButton(this);
        b.setImageResource(dibujo);
        b.setImageTintList(ColorStateList.valueOf(texto));
        b.setBackground(onda(null, 24));
        b.setContentDescription(que);
        if (Build.VERSION.SDK_INT >= 26) b.setTooltipText(que);
        b.setOnClickListener(f);
        return b;
    }

    void avisa(String t) {
        Toast.makeText(this, t, Toast.LENGTH_LONG).show();
    }

    void pregunta(String t, Runnable si, Runnable no) {
        new AlertDialog.Builder(this)
            .setMessage(t)
            .setPositiveButton("Permitir", (d, i) -> si.run())
            .setNegativeButton("No", (d, i) -> no.run())
            .setOnCancelListener(d -> no.run())
            .show();
    }

    void monta() {
        todo = columna();
        todo.setBackgroundColor(barra);
        todo.setFitsSystemWindows(true);
        tira = fila();
        tira.setPadding(dp(4), dp(6), dp(4), dp(6));
        LinearLayout caja = fila();
        caja.setBackground(pildora(campo, 22));
        escudo = boton(R.drawable.escudo, "Escudo", v -> panelEscudo());
        caja.addView(escudo, new LinearLayout.LayoutParams(dp(40), dp(42)));
        cuenta = letra("", 11, acento);
        cuenta.setTypeface(null, Typeface.BOLD);
        caja.addView(cuenta);
        dir = new EditText(this);
        dir.setBackground(null);
        dir.setSingleLine();
        dir.setTextSize(15);
        dir.setTextColor(texto);
        dir.setHintTextColor(suave);
        dir.setHint("Busca o escribe una dirección");
        dir.setSelectAllOnFocus(true);
        dir.setPadding(dp(4), 0, dp(12), 0);
        dir.setId(R.id.direccion);
        dir.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        dir.setImeOptions(
            EditorInfo.IME_ACTION_GO |
                EditorInfo.IME_FLAG_NO_EXTRACT_UI |
                (priv() ? EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING : 0)
        );
        dir.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
        dir.setOnEditorActionListener((v, a, e) -> {
            if (e != null && e.getAction() != KeyEvent.ACTION_DOWN) return true;
            ir(dir.getText().toString());
            return true;
        });
        dir.setOnFocusChangeListener((v, si) -> {
            if (si) {
                if (actual != null) dir.setText(actual.url);
                dir.selectAll();
            } else {
                sugiere.setVisibility(View.GONE);
                pinta();
            }
        });
        dir.addTextChangedListener(
            new TextWatcher() {
                public void beforeTextChanged(CharSequence s, int a, int b, int c) {}

                public void onTextChanged(CharSequence s, int a, int b, int c) {}

                public void afterTextChanged(Editable s) {
                    if (dir.hasFocus()) sugiereCon(s.toString());
                }
            }
        );
        caja.addView(dir, new LinearLayout.LayoutParams(0, dp(42), 1));
        tira.addView(caja, new LinearLayout.LayoutParams(0, dp(42), 1));
        numero = letra("1", 12, texto);
        numero.setTypeface(null, Typeface.BOLD);
        numero.setGravity(Gravity.CENTER);
        GradientDrawable g = pildora(0, 6);
        g.setStroke(dp(2), texto);
        numero.setBackground(g);
        numero.setContentDescription("Pestañas");
        FrameLayout f = new FrameLayout(this);
        f.setBackground(onda(null, 24));
        f.setContentDescription("Pestañas");
        f.setOnClickListener(v -> listaPestanas());
        f.addView(numero, new FrameLayout.LayoutParams(dp(24), dp(24), Gravity.CENTER));
        tira.addView(f, new LinearLayout.LayoutParams(dp(46), dp(46)));
        tira.addView(boton(R.drawable.menu, "Menú", this::menu), new LinearLayout.LayoutParams(dp(42), dp(46)));
        todo.addView(tira);
        avance = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
        avance.setProgressTintList(ColorStateList.valueOf(acento));
        avance.setProgressBackgroundTintList(ColorStateList.valueOf(raya));
        avance.setVisibility(View.INVISIBLE);
        avance.setPadding(0, 0, 0, 0);
        todo.addView(avance, new LinearLayout.LayoutParams(-1, dp(3)));
        hueco = new FrameLayout(this);
        hueco.setBackgroundColor(fondo);
        inicio = new ScrollView(this);
        inicio.setFillViewport(true);
        inicio.setBackgroundColor(fondo);
        hueco.addView(inicio, new FrameLayout.LayoutParams(-1, -1));
        sugiere = new ListView(this);
        sugiere.setBackgroundColor(barra);
        sugiere.setDivider(null);
        sugiere.setVisibility(View.GONE);
        sugiere.setElevation(dp(6));
        sugiere.setOnItemClickListener((a, v, i, x) -> ir(ofrece.get(i).url));
        hueco.addView(sugiere, new FrameLayout.LayoutParams(-1, -2));
        todo.addView(hueco, new LinearLayout.LayoutParams(-1, 0, 1));
        setContentView(todo);
    }

    /** En incógnito no se sugiere nada: la lista viene vacía. */
    void sugiereCon(String t) {
        ofrece = Datos.sugerencias(t);
        sugiere.setAdapter(new Filas(ofrece, null, null));
        sugiere.setVisibility(ofrece.isEmpty() ? View.GONE : View.VISIBLE);
    }

    /** Una lista de webs con título y dirección, y si hace falta un botón de quitar. */
    final class Filas extends ArrayAdapter<Datos.Web> {

        final java.util.function.Consumer<Datos.Web> quita;
        final DateFormat hora;

        Filas(List<Datos.Web> l, java.util.function.Consumer<Datos.Web> quita, DateFormat hora) {
            super(Ventana.this, 0, l);
            this.quita = quita;
            this.hora = hora;
        }

        @Override
        public View getView(int i, View v, ViewGroup g) {
            Datos.Web w = getItem(i);
            LinearLayout f = fila();
            f.setPadding(dp(16), dp(9), dp(8), dp(9));
            LinearLayout c = columna();
            TextView a = letra(w.titulo, 15, texto),
                b = letra(
                    (hora == null ? "" : hora.format(new Date(w.t)) + " · ") +
                        w.url.replaceFirst("^https?://(www\\.)?", ""),
                    12,
                    suave
                );
            for (TextView x : new TextView[] { a, b }) {
                x.setSingleLine();
                x.setEllipsize(TextUtils.TruncateAt.END);
                c.addView(x);
            }
            f.addView(c, new LinearLayout.LayoutParams(0, -2, 1));
            if (quita != null) {
                ImageButton x = boton(R.drawable.equis, "Quitar", y -> quita.accept(w));
                x.setFocusable(false);
                x.setImageTintList(ColorStateList.valueOf(suave));
                f.addView(x, new LinearLayout.LayoutParams(dp(42), dp(42)));
            }
            return f;
        }
    }

    // --- inicio ---
    void pintaInicio() {
        LinearLayout c = columna();
        c.setGravity(Gravity.CENTER_HORIZONTAL);
        c.setPadding(dp(20), dp(56), dp(20), dp(24));
        SpannableString s = new SpannableString("Ruster");
        s.setSpan(new android.text.style.ForegroundColorSpan(0xffe5262b), 1, 2, 0);
        TextView r = letra("", 52, texto);
        r.setText(s);
        r.setTypeface(Typeface.create("sans-serif", Typeface.BOLD));
        r.setLetterSpacing(-.04f);
        c.addView(r, new LinearLayout.LayoutParams(-2, -2));
        if (priv()) {
            TextView t = letra("Incógnito", 18, acento);
            c.addView(t, new LinearLayout.LayoutParams(-2, -2));
            TextView x = letra(
                "No se guarda el historial ni las cookies, y no salen sugerencias. Lo que descargues sí se queda. Tu operadora y las webs siguen viendo tu conexión.",
                14,
                suave
            );
            x.setGravity(Gravity.CENTER);
            x.setPadding(dp(12), dp(16), dp(12), 0);
            c.addView(x);
        }
        TextView b = letra("Busca en " + Datos.buscador(), 16, suave);
        b.setBackground(onda(pildora(campo, 26), 26));
        b.setGravity(Gravity.CENTER_VERTICAL);
        b.setPadding(dp(22), 0, dp(22), 0);
        b.setOnClickListener(v -> enfoca());
        LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(-1, dp(52));
        l.topMargin = dp(28);
        c.addView(b, l);
        if (!priv()) {
            // En incógnito no se enseña nada de lo visitado.
            LinkedHashMap<String, Datos.Web> m = new LinkedHashMap<>();
            for (Datos.Web w : Datos.favoritos()) if (m.size() < 8) m.put(Datos.huesped(w.url), w);
            for (Datos.Web w : Datos.frecuentes()) if (m.size() < 12) m.putIfAbsent(Datos.huesped(w.url), w);
            GridLayout g = new GridLayout(this);
            g.setColumnCount(4);
            int ancho = (Math.min(getResources().getDisplayMetrics().widthPixels, dp(560)) - dp(40)) / 4;
            for (Datos.Web w : m.values()) {
                String n = Datos.huesped(w.url);
                LinearLayout x = columna();
                x.setGravity(Gravity.CENTER_HORIZONTAL);
                x.setPadding(dp(4), dp(12), dp(4), dp(8));
                x.setBackground(onda(null, 12));
                x.setOnClickListener(v -> ir(w.url));
                int k = 0;
                for (char q : n.toCharArray()) k += q;
                TextView i = letra(n.isEmpty() ? "?" : n.substring(0, 1).toUpperCase(), 19, Color.WHITE);
                i.setGravity(Gravity.CENTER);
                i.setBackground(pildora(Color.HSVToColor(new float[] { (k * 47) % 360, .62f, .68f }), 23));
                x.addView(i, new LinearLayout.LayoutParams(dp(46), dp(46)));
                TextView t = letra(n, 12, texto);
                t.setSingleLine();
                t.setEllipsize(TextUtils.TruncateAt.END);
                t.setGravity(Gravity.CENTER);
                t.setPadding(0, dp(7), 0, 0);
                x.addView(t, new LinearLayout.LayoutParams(-1, -2));
                g.addView(x, new ViewGroup.LayoutParams(ancho, -2));
            }
            LinearLayout.LayoutParams q = new LinearLayout.LayoutParams(-2, -2);
            q.topMargin = dp(22);
            c.addView(g, q);
            View e = new View(this);
            c.addView(e, new LinearLayout.LayoutParams(1, 0, 1));
            TextView d = letra("♥ Apoya Ruster con un donativo de 5 €", 13, suave);
            d.setPadding(dp(12), dp(28), dp(12), dp(8));
            d.setOnClickListener(v ->
                ir(
                    "https://www.paypal.com/cgi-bin/webscr?cmd=_xclick&no_shipping=1&business=yuanxvalencia%40gmail.com&item_name=Ruster&amount=5.00&currency_code=EUR"
                )
            );
            c.addView(d, new LinearLayout.LayoutParams(-2, -2));
        }
        inicio.removeAllViews();
        inicio.addView(c, new FrameLayout.LayoutParams(-1, -1));
    }

    // --- pestañas ---
    void nueva(String u) {
        if (!u.isEmpty() && actual != null && actual.w == null && actual.url.isEmpty()) {
            actual.carga(u);
            return;
        }
        Pestana p = new Pestana();
        pestanas.add(actual == null ? pestanas.size() : pestanas.indexOf(actual) + 1, p);
        elige(p);
        if (!u.isEmpty()) p.carga(u);
    }

    void elige(Pestana p) {
        if (actual != null && actual != p && actual.w != null) actual.w.onPause();
        actual = p;
        dir.clearFocus();
        teclado(false);
        if (p.w == null && !p.url.isEmpty()) p.carga(p.url);
        enseña();
    }

    void enseña() {
        for (int i = hueco.getChildCount() - 1; i >= 0; i--) if (
            hueco.getChildAt(i) instanceof WebView && hueco.getChildAt(i) != actual.w
        ) hueco.removeViewAt(i);
        boolean ini = actual.w == null;
        if (!ini) {
            if (actual.w.getParent() == null) hueco.addView(actual.w, 0, new FrameLayout.LayoutParams(-1, -1));
            actual.w.onResume();
        }
        if (ini) pintaInicio();
        inicio.setVisibility(ini ? View.VISIBLE : View.GONE);
        avance.setVisibility(!ini && actual.va < 100 ? View.VISIBLE : View.INVISIBLE);
        pinta();
    }

    void cierra(Pestana p) {
        int i = pestanas.indexOf(p);
        if (i < 0) return;
        pestanas.remove(i);
        if (!p.url.isEmpty()) cerradas.push(p.url);
        p.destruye();
        if (pestanas.isEmpty()) {
            if (priv()) {
                finishAndRemoveTask();
                return;
            }
            actual = null;
            nueva("");
        } else if (p == actual) elige(pestanas.get(Math.min(i, pestanas.size() - 1)));
        else pinta();
    }

    void ir(String t) {
        String u = Datos.direccion(t);
        dir.clearFocus();
        teclado(false);
        if (u.isEmpty()) return;
        actual.carga(u);
    }

    void enfoca() {
        dir.requestFocus();
        teclado(true);
    }

    void teclado(boolean si) {
        InputMethodManager m = getSystemService(InputMethodManager.class);
        if (si) m.showSoftInput(dir, 0);
        else m.hideSoftInputFromWindow(dir.getWindowToken(), 0);
    }

    void pinta() {
        if (actual == null) return;
        numero.setText(pestanas.size() > 99 ? ":D" : String.valueOf(pestanas.size()));
        if (!dir.hasFocus()) dir.setText(
            actual.url.matches(
                "https://([^/]+\\.)?(google|bing|ecosia|brave|duckduckgo)\\.[^/]+/search\\?.*|https://duckduckgo\\.com/\\?.*"
            )
                ? Objects.toString(Uri.parse(actual.url).getQueryParameter("q"), actual.url)
                : actual.url.replaceFirst("^https://(www\\.)?", "").replaceFirst("/$", "")
        );
        pintaEscudo();
    }

    void pintaEscudo() {
        if (actual == null) return;
        boolean si = !actual.url.isEmpty() && Escudo.encendido(actual.url);
        int n = actual.quitados.get();
        escudo.setImageTintList(ColorStateList.valueOf(si ? 0xffd3562b : suave));
        escudo.setAlpha(actual.url.isEmpty() ? .4f : 1);
        cuenta.setText(si && n > 0 ? (n > 999 ? "999+" : String.valueOf(n)) : "");
    }

    void listaPestanas() {
        Dialog d = pagina(priv() ? "Incógnito" : "Pestañas");
        LinearLayout c = d.findViewById(android.R.id.content).findViewWithTag("cuerpo");
        LinearLayout b = fila();
        b.setPadding(dp(12), 0, dp(12), dp(8));
        b.addView(
            accion("Nueva", () -> {
                d.dismiss();
                nueva("");
            })
        );
        if (!priv()) b.addView(
            accion("Incógnito", () -> {
                d.dismiss();
                incognito(null);
            })
        );
        b.addView(
            accion("Cerrar todas", () -> {
                d.dismiss();
                for (Pestana p : new ArrayList<>(pestanas)) if (p != actual) cierra(p);
                cierra(actual);
            })
        );
        c.addView(b);
        ScrollView s = new ScrollView(this);
        LinearLayout l = columna();
        s.addView(l);
        c.addView(s, new LinearLayout.LayoutParams(-1, 0, 1));
        for (Pestana p : pestanas) {
            LinearLayout f = fila();
            f.setPadding(dp(14), dp(10), dp(6), dp(10));
            f.setBackground(onda(pildora(p == actual ? campo : 0, 12), 12));
            LinearLayout t = columna();
            TextView a = letra(
                    p.titulo.isEmpty() ? (p.url.isEmpty() ? "Nueva pestaña" : Datos.huesped(p.url)) : p.titulo,
                    15,
                    texto
                ),
                x = letra(p.url.isEmpty() ? "Inicio" : Datos.huesped(p.url), 12, suave);
            for (TextView y : new TextView[] { a, x }) {
                y.setSingleLine();
                y.setEllipsize(TextUtils.TruncateAt.END);
                t.addView(y);
            }
            f.addView(t, new LinearLayout.LayoutParams(0, -2, 1));
            f.addView(
                boton(R.drawable.equis, "Cerrar", v -> {
                    boolean ult = pestanas.size() == 1;
                    cierra(p);
                    l.removeView(f);
                    if (ult) d.dismiss();
                }),
                new LinearLayout.LayoutParams(dp(44), dp(44))
            );
            f.setOnClickListener(v -> {
                d.dismiss();
                elige(p);
            });
            LinearLayout.LayoutParams m = new LinearLayout.LayoutParams(-1, -2);
            m.setMargins(dp(8), dp(2), dp(8), dp(2));
            l.addView(f, m);
        }
        d.show();
    }

    // --- menús ---
    TextView accion(String t, Runnable f) {
        TextView b = letra(t, 14, acento);
        b.setTypeface(null, Typeface.BOLD);
        b.setPadding(dp(14), dp(9), dp(14), dp(9));
        b.setBackground(onda(pildora(campo, 18), 18));
        b.setOnClickListener(v -> f.run());
        LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(-2, -2);
        l.setMargins(dp(4), dp(4), dp(4), dp(4));
        b.setLayoutParams(l);
        return b;
    }

    /** Una página entera por encima, con su título y su botón de volver. */
    Dialog pagina(String titulo) {
        Dialog d = new Dialog(this, getApplicationInfo().theme);
        d.requestWindowFeature(Window.FEATURE_NO_TITLE);
        LinearLayout c = columna();
        c.setTag("cuerpo");
        c.setBackgroundColor(fondo);
        c.setFitsSystemWindows(true);
        LinearLayout f = fila();
        f.setPadding(dp(6), dp(6), dp(12), dp(6));
        f.addView(boton(R.drawable.atras, "Volver", v -> d.dismiss()), new LinearLayout.LayoutParams(dp(46), dp(46)));
        TextView t = letra(titulo, 20, texto);
        t.setTypeface(null, Typeface.BOLD);
        t.setPadding(dp(8), 0, 0, 0);
        f.addView(t);
        c.addView(f);
        d.setContentView(c);
        d.getWindow().setLayout(-1, -1);
        d.getWindow().setStatusBarColor(fondo);
        d.getWindow().setNavigationBarColor(fondo);
        if (priv()) d.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        if (!priv() && getResources().getBoolean(R.bool.claro)) c.setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
        );
        return d;
    }

    void menu(View v) {
        PopupMenu m = new PopupMenu(this, v, Gravity.END);
        Menu x = m.getMenu();
        boolean web = !actual.url.isEmpty();
        LinkedHashMap<String, Runnable> l = new LinkedHashMap<>();
        if (web) {
            if (actual.w != null && actual.w.canGoForward()) l.put("Adelante", () -> actual.w.goForward());
            l.put(actual.va < 100 ? "Parar" : "Recargar", () -> {
                if (actual.va < 100) actual.w.stopLoading();
                else actual.w.reload();
            });
        }
        l.put("Nueva pestaña", () -> nueva(""));
        if (!priv()) l.put("Nueva de incógnito", () -> incognito(null));
        if (!cerradas.isEmpty()) l.put("Volver a abrir la cerrada", () -> nueva(cerradas.pop()));
        if (web) {
            boolean fav = Datos.favorito(actual.url);
            if (!priv()) l.put(fav ? "Quitar de favoritos" : "Añadir a favoritos", () -> {
                Datos.ponFavorito(actual.url, actual.titulo, !fav);
                avisa(fav ? "Quitado de favoritos" : "Añadido a favoritos");
            });
            l.put("Compartir", () -> comparte(actual.url));
            l.put("Buscar en la página", this::busca);
            l.put(actual.escritorio ? "Versión para móvil" : "Versión de ordenador", () -> {
                actual.escritorio = !actual.escritorio;
                actual.identidad();
                actual.w.reload();
            });
        }
        l.put("Favoritos", this::favoritos);
        if (!priv()) l.put("Historial", this::historial);
        l.put("Descargas", () -> {
            try {
                startActivity(new Intent(DownloadManager.ACTION_VIEW_DOWNLOADS));
            } catch (ActivityNotFoundException e) {
                avisa("Están en la carpeta Descargas del móvil");
            }
        });
        if (!priv()) l.put("Ajustes", this::ajustes);
        else l.put("Cerrar incógnito", this::finishAndRemoveTask);
        for (String t : l.keySet()) x.add(t);
        m.setOnMenuItemClickListener(i -> {
            l.get(i.getTitle().toString()).run();
            return true;
        });
        m.show();
    }

    void incognito(String u) {
        Intent i = new Intent(this, Privada.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (u != null) i.setAction(Intent.ACTION_VIEW).setData(Uri.parse(u));
        startActivity(i);
    }

    void comparte(String u) {
        startActivity(
            Intent.createChooser(
                new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, u),
                null
            )
        );
    }

    void copia(String t) {
        getSystemService(android.content.ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("Ruster", t));
        avisa("Copiado");
    }

    boolean menuEnlace(Pestana p) {
        WebView.HitTestResult h = p.w.getHitTestResult();
        int t = h.getType();
        String u = h.getExtra();
        if (u == null) return false;
        boolean img = t == WebView.HitTestResult.IMAGE_TYPE,
            enl = t == WebView.HitTestResult.SRC_ANCHOR_TYPE,
            dos = t == WebView.HitTestResult.SRC_IMAGE_ANCHOR_TYPE;
        if (!img && !enl && !dos) return false;
        if (dos) {
            Message m = new Handler(Looper.getMainLooper(), x -> {
                String a = x.getData().getString("url");
                menuDe(a == null ? u : a, u);
                return true;
            }).obtainMessage();
            p.w.requestFocusNodeHref(m);
            return true;
        }
        menuDe(enl ? u : null, img ? u : null);
        return true;
    }

    void menuDe(String enlace, String imagen) {
        LinkedHashMap<String, Runnable> l = new LinkedHashMap<>();
        if (enlace != null) {
            l.put("Abrir en una pestaña nueva", () -> nueva(enlace));
            if (!priv()) l.put("Abrir en incógnito", () -> incognito(enlace));
            l.put("Copiar el enlace", () -> copia(enlace));
            l.put("Compartir el enlace", () -> comparte(enlace));
        }
        if (imagen != null) {
            l.put("Ver la imagen", () -> nueva(imagen));
            l.put("Descargar la imagen", () -> baja(imagen, agente, null, null));
        }
        String[] t = l.keySet().toArray(new String[0]);
        new AlertDialog.Builder(this)
            .setTitle(enlace != null ? enlace : "Imagen")
            .setItems(t, (d, i) -> l.get(t[i]).run())
            .show();
    }

    void busca() {
        LinearLayout f = fila();
        f.setBackgroundColor(barra);
        f.setPadding(dp(12), 0, dp(4), 0);
        f.setElevation(dp(6));
        EditText e = linea("Buscar en la página", false);
        e.setTextColor(texto);
        e.setHintTextColor(suave);
        TextView n = letra("", 13, suave);
        f.addView(e, new LinearLayout.LayoutParams(0, dp(50), 1));
        f.addView(n);
        WebView w = actual.w;
        w.setFindListener((a, c, fin) -> n.setText(c == 0 ? "0" : a + 1 + "/" + c));
        e.addTextChangedListener(
            new TextWatcher() {
                public void beforeTextChanged(CharSequence s, int a, int b, int c) {}

                public void onTextChanged(CharSequence s, int a, int b, int c) {}

                public void afterTextChanged(Editable s) {
                    w.findAllAsync(s.toString());
                }
            }
        );
        f.addView(
            boton(R.drawable.adelante, "Siguiente", v -> w.findNext(true)),
            new LinearLayout.LayoutParams(dp(44), dp(46))
        );
        f.addView(
            boton(R.drawable.equis, "Cerrar", v -> {
                w.clearMatches();
                w.setFindListener(null);
                hueco.removeView(f);
                getSystemService(InputMethodManager.class).hideSoftInputFromWindow(v.getWindowToken(), 0);
            }),
            new LinearLayout.LayoutParams(dp(44), dp(46))
        );
        hueco.addView(f, new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM));
        e.requestFocus();
        getSystemService(InputMethodManager.class).showSoftInput(e, 0);
    }

    void panelEscudo() {
        if (actual.url.isEmpty()) return;
        String u = actual.url,
            h = Datos.huesped(u);
        boolean si = Escudo.encendido(u);
        int n = actual.quitados.get();
        new AlertDialog.Builder(this)
            .setTitle(h)
            .setMessage(
                si
                    ? "Escudo encendido.\n" +
                          (n == 1
                              ? "Se ha quitado 1 anuncio o rastreador."
                              : "Se han quitado " + n + " anuncios y rastreadores.")
                    : Escudo.delicada(u)
                      ? "Escudo apagado. En bancos, pagos y sitios oficiales empieza así, para que nada falle."
                      : "Escudo apagado en esta web."
            )
            .setPositiveButton(si ? "Apagar en esta web" : "Encender en esta web", (d, i) -> {
                Escudo.cambiaWeb(u);
                actual.quitados.set(0);
                if (actual.w != null) actual.w.reload();
                pinta();
            })
            .setNegativeButton("Cerrar", null)
            .show();
    }

    void favoritos() {
        Dialog d = pagina("Favoritos");
        LinearLayout c = d.findViewById(android.R.id.content).findViewWithTag("cuerpo");
        ListView l = new ListView(this);
        l.setDivider(null);
        TextView n = letra("Añade webs desde el menú y saldrán aquí y en el inicio.", 15, suave);
        n.setPadding(dp(20), dp(24), dp(20), 0);
        c.addView(n);
        c.addView(l, new LinearLayout.LayoutParams(-1, 0, 1));
        Runnable[] r = new Runnable[1];
        r[0] = () -> {
            List<Datos.Web> x = Datos.favoritos();
            n.setVisibility(x.isEmpty() ? View.VISIBLE : View.GONE);
            l.setAdapter(
                new Filas(
                    x,
                    priv()
                        ? null
                        : w -> {
                              Datos.ponFavorito(w.url, null, false);
                              r[0].run();
                          },
                    null
                )
            );
            l.setOnItemClickListener((a, v, i, k) -> {
                d.dismiss();
                ir(x.get(i).url);
            });
        };
        r[0].run();
        d.setOnDismissListener(x -> {
            if (actual != null && actual.w == null) pintaInicio();
        });
        d.show();
    }

    void historial() {
        Dialog d = pagina("Historial");
        LinearLayout c = d.findViewById(android.R.id.content).findViewWithTag("cuerpo");
        EditText q = linea("Buscar en el historial", false);
        q.setTextColor(texto);
        q.setHintTextColor(suave);
        LinearLayout.LayoutParams m = new LinearLayout.LayoutParams(-1, dp(48));
        m.setMargins(dp(14), 0, dp(14), 0);
        c.addView(q, m);
        LinearLayout f = fila();
        f.setPadding(dp(10), 0, dp(10), dp(4));
        HorizontalScrollView hs = new HorizontalScrollView(this);
        hs.setHorizontalScrollBarEnabled(false);
        hs.addView(f);
        c.addView(hs);
        ListView l = new ListView(this);
        l.setDivider(null);
        TextView n = letra("Aquí saldrán las webs que visites.", 15, suave);
        n.setPadding(dp(20), dp(24), dp(20), 0);
        c.addView(n);
        c.addView(l, new LinearLayout.LayoutParams(-1, 0, 1));
        Calendar k = Calendar.getInstance();
        k.set(Calendar.HOUR_OF_DAY, 0);
        k.set(Calendar.MINUTE, 0);
        k.set(Calendar.SECOND, 0);
        k.set(Calendar.MILLISECOND, 0);
        long hoy = k.getTimeInMillis();
        k.add(Calendar.DAY_OF_MONTH, -((k.get(Calendar.DAY_OF_WEEK) + 5) % 7));
        long semana = k.getTimeInMillis();
        k.setTimeInMillis(hoy);
        k.set(Calendar.DAY_OF_MONTH, 1);
        long mes = k.getTimeInMillis();
        String[] t = { "Todo", "Hoy", "Esta semana", "Este mes" };
        long[] desde = { 0, hoy, semana, mes };
        int[] cual = { 0 };
        List<TextView> bs = new ArrayList<>();
        Runnable[] r = new Runnable[1];
        r[0] = () -> {
            List<Datos.Web> x = Datos.historial(q.getText().toString(), desde[cual[0]], 1000);
            n.setVisibility(x.isEmpty() ? View.VISIBLE : View.GONE);
            for (int i = 0; i < bs.size(); i++) bs.get(i).setTextColor(i == cual[0] ? acento : suave);
            l.setAdapter(
                new Filas(
                    x,
                    w -> {
                        int y = l.getFirstVisiblePosition();
                        Datos.quita(w.url);
                        r[0].run();
                        l.setSelection(y);
                    },
                    cual[0] == 1
                        ? DateFormat.getTimeInstance(DateFormat.SHORT)
                        : DateFormat.getDateTimeInstance(DateFormat.SHORT, DateFormat.SHORT)
                )
            );
            l.setOnItemClickListener((a, v, i, z) -> {
                d.dismiss();
                ir(x.get(i).url);
            });
        };
        for (int i = 0; i < t.length; i++) {
            int j = i;
            TextView b = accion(t[i], () -> {
                cual[0] = j;
                r[0].run();
            });
            bs.add(b);
            f.addView(b);
        }
        TextView b = accion("Borrar todo el historial", () ->
            new AlertDialog.Builder(this)
                .setMessage("¿Borrar todo el historial? No se puede deshacer.")
                .setPositiveButton("Borrar todo", (y, i) -> {
                    Datos.quitaDesde(0);
                    cerradas.clear();
                    r[0].run();
                })
                .setNegativeButton("Cancelar", null)
                .show()
        );
        b.setTextColor(0xffd93025);
        LinearLayout z = fila();
        z.setGravity(Gravity.END);
        z.setPadding(dp(10), 0, dp(10), dp(8));
        z.addView(b);
        c.addView(z);
        q.addTextChangedListener(
            new TextWatcher() {
                public void beforeTextChanged(CharSequence s, int a, int e, int g) {}

                public void onTextChanged(CharSequence s, int a, int e, int g) {}

                public void afterTextChanged(Editable s) {
                    r[0].run();
                }
            }
        );
        r[0].run();
        d.setOnDismissListener(x -> {
            if (actual != null && actual.w == null) pintaInicio();
        });
        d.show();
    }

    void ajustes() {
        Dialog d = pagina("Ajustes");
        LinearLayout c = d.findViewById(android.R.id.content).findViewWithTag("cuerpo"),
            l = columna();
        ScrollView s = new ScrollView(this);
        s.addView(l);
        c.addView(s, new LinearLayout.LayoutParams(-1, 0, 1));
        SharedPreferences a = Datos.ajustes;
        Runnable otra = () -> {
            d.dismiss();
            ajustes();
        };
        ajuste(l, "Buscador", Datos.buscador(), () -> {
            String[] b = Datos.BUSCADORES.keySet().toArray(new String[0]);
            new AlertDialog.Builder(this)
                .setTitle("Buscador")
                .setItems(b, (x, i) -> {
                    a.edit().putString("buscador", b[i]).commit();
                    otra.run();
                    if (actual.w == null) pintaInicio();
                })
                .show();
        });
        ajuste(
            l,
            "Navegador predeterminado",
            "Que los enlaces de otras aplicaciones se abran con Ruster",
            this::predeterminado
        );
        long m = a.getLong("listasMirado", 0);
        ajuste(
            l,
            "Actualizar las listas del escudo",
            m == 0
                ? "Son las que venían con Ruster. Se actualizan solas con wifi y cargando"
                : "Al día desde el " +
                      DateFormat.getDateTimeInstance(DateFormat.MEDIUM, DateFormat.SHORT).format(new Date(m)) +
                      " · " +
                      a.getInt("listasCuantas", 0) +
                      " listas. Se actualizan solas con wifi y cargando",
            () -> {
                avisa("Actualizando las listas…");
                Listas.ahora(this, mal ->
                    runOnUiThread(() -> {
                        avisa(mal == null ? "Listas al día" : "No se han podido actualizar: " + mal);
                        if (d.isShowing()) otra.run();
                    })
                );
            }
        );
        ajuste(l, "Borrar datos de navegación", "Historial, cookies y archivos temporales", () -> {
            String[] t = { "Historial", "Cookies (cierra tus sesiones)", "Archivos temporales" };
            boolean[] v = { true, false, true };
            new AlertDialog.Builder(this)
                .setTitle("Borrar datos")
                .setMultiChoiceItems(t, v, (x, i, b) -> v[i] = b)
                .setPositiveButton("Borrar", (x, i) -> {
                    if (v[0]) {
                        Datos.quitaDesde(0);
                        cerradas.clear();
                    }
                    if (v[1]) {
                        CookieManager.getInstance().removeAllCookies(null);
                        WebStorage.getInstance().deleteAllData();
                    }
                    if (v[2]) {
                        WebView w = new WebView(this);
                        w.clearCache(true);
                        w.destroy();
                    }
                    avisa("Datos borrados");
                })
                .setNegativeButton("Cancelar", null)
                .show();
        });
        String v = "";
        try {
            v = getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        } catch (PackageManager.NameNotFoundException e) {
            /* es él mismo */
        }
        String mot = "";
        if (Build.VERSION.SDK_INT >= 26 && WebView.getCurrentWebViewPackage() != null) mot =
            " · motor " + WebView.getCurrentWebViewPackage().versionName;
        ajuste(l, "Ruster " + v, "Para Android" + mot + ". Código con licencia MPL 2.0", () -> {
            try {
                TextView t = letra(asset("licencias.txt"), 12, texto);
                t.setPadding(dp(20), dp(12), dp(20), dp(12));
                ScrollView z = new ScrollView(this);
                z.addView(t);
                new AlertDialog.Builder(this).setTitle("Licencias").setView(z).setPositiveButton("Cerrar", null).show();
            } catch (java.io.IOException e) {
                avisa("No se han podido leer");
            }
        });
        d.show();
    }

    void ajuste(LinearLayout l, String t, String s, Runnable f) {
        LinearLayout c = columna();
        c.setPadding(dp(20), dp(14), dp(20), dp(14));
        c.setBackground(onda(null, 0));
        c.addView(letra(t, 16, texto));
        c.addView(letra(s, 13, suave));
        c.setOnClickListener(v -> f.run());
        l.addView(c);
    }

    void predeterminado() {
        if (Build.VERSION.SDK_INT >= 29) {
            RoleManager r = getSystemService(RoleManager.class);
            if (r != null && r.isRoleAvailable(RoleManager.ROLE_BROWSER)) {
                if (r.isRoleHeld(RoleManager.ROLE_BROWSER)) avisa("Ruster ya es tu navegador");
                else startActivityForResult(r.createRequestRoleIntent(RoleManager.ROLE_BROWSER), PREDETERMINADO);
                return;
            }
        }
        try {
            startActivity(new Intent(android.provider.Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS));
        } catch (ActivityNotFoundException e) {
            avisa("Se cambia en los ajustes del móvil, en Aplicaciones");
        }
    }

    // --- descargas, otras aplicaciones y permisos ---
    void baja(String u, String a, String disp, String mime) {
        if (!u.startsWith("http")) {
            avisa("Este archivo lo crea la propia página y aún no se puede descargar");
            return;
        }
        String n = URLUtil.guessFileName(u, disp, mime);
        Runnable r = () -> {
            try {
                DownloadManager.Request q = new DownloadManager.Request(Uri.parse(u))
                    .setTitle(n)
                    .setMimeType(mime)
                    .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                    .setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, n)
                    .addRequestHeader("User-Agent", a);
                String k = CookieManager.getInstance().getCookie(u);
                if (k != null) q.addRequestHeader("Cookie", k);
                if (actual != null && !actual.url.isEmpty()) q.addRequestHeader(
                    "Referer",
                    Datos.origen(actual.url) + "/"
                );
                getSystemService(DownloadManager.class).enqueue(q);
                avisa("Descargando " + n);
            } catch (RuntimeException e) {
                avisa("No se ha podido descargar: " + e.getMessage());
            }
        };
        new AlertDialog.Builder(this)
            .setMessage("¿Descargar " + n + "?")
            .setPositiveButton("Descargar", (d, i) -> {
                if (Build.VERSION.SDK_INT < 29) permite(
                    Collections.singletonList(Manifest.permission.WRITE_EXTERNAL_STORAGE),
                    r,
                    () -> avisa("Sin ese permiso no se puede guardar")
                );
                else r.run();
            })
            .setNegativeButton("Cancelar", null)
            .show();
    }

    /** Enlaces que son de otra aplicación. Se pregunta siempre, y nunca se deja elegir a la web qué parte de ella se abre. */
    void fuera(String u) {
        Intent i;
        String otra = null;
        try {
            i = u.startsWith("intent:")
                ? Intent.parseUri(u, Intent.URI_INTENT_SCHEME)
                : new Intent(Intent.ACTION_VIEW, Uri.parse(u));
        } catch (java.net.URISyntaxException e) {
            return;
        }
        otra = i.getStringExtra("browser_fallback_url");
        i.addCategory(Intent.CATEGORY_BROWSABLE);
        i.setComponent(null);
        i.setSelector(null);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        i.replaceExtras((Bundle) null);
        if (getPackageName().equals(i.getPackage())) return;
        String vuelta = otra != null && otra.startsWith("http") ? otra : null;
        new AlertDialog.Builder(this)
            .setMessage(Datos.huesped(actual.pagina) + " quiere abrir otra aplicación")
            .setPositiveButton("Abrir", (d, n) -> {
                try {
                    startActivity(i);
                } catch (ActivityNotFoundException | SecurityException e) {
                    if (vuelta != null) actual.carga(vuelta);
                    else avisa("No hay ninguna aplicación para ese enlace");
                }
            })
            .setNegativeButton("No", (d, n) -> {
                if (vuelta != null) actual.carga(vuelta);
            })
            .show();
    }

    void permite(List<String> l, Runnable si, Runnable no) {
        List<String> f = new ArrayList<>();
        for (String p : l) if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) f.add(p);
        if (f.isEmpty()) {
            si.run();
            return;
        }
        alPermitir = si;
        alNegar = no;
        requestPermissions(f.toArray(new String[0]), PERMISOS);
    }

    @Override
    public void onRequestPermissionsResult(int q, String[] p, int[] r) {
        boolean si = false;
        for (int x : r) si |= x == PackageManager.PERMISSION_GRANTED;
        if (q == PERMISOS && alPermitir != null) (si ? alPermitir : alNegar).run();
        alPermitir = alNegar = null;
    }

    @Override
    protected void onActivityResult(int q, int r, Intent i) {
        if (q != ARCHIVO || alElegir == null) return;
        Uri[] u = null;
        if (r == RESULT_OK && i != null) {
            if (i.getClipData() != null) {
                u = new Uri[i.getClipData().getItemCount()];
                for (int k = 0; k < u.length; k++) u[k] = i.getClipData().getItemAt(k).getUri();
            } else u = WebChromeClient.FileChooserParams.parseResult(r, i);
        }
        alElegir.onReceiveValue(u);
        alElegir = null;
    }

    // --- vida de la ventana ---
    void entera(boolean si) {
        getWindow()
            .getDecorView()
            .setSystemUiVisibility(
                si
                    ? View.SYSTEM_UI_FLAG_FULLSCREEN |
                          View.SYSTEM_UI_FLAG_HIDE_NAVIGATION |
                          View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    : !priv() && getResources().getBoolean(R.bool.claro)
                      ? View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
                      : 0
            );
        setRequestedOrientation(
            si
                ? android.content.pm.ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
                : android.content.pm.ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED
        );
    }

    @Override
    public void onBackPressed() {
        if (completa != null) {
            new Cromo(actual).onHideCustomView();
            return;
        }
        if (dir.hasFocus()) {
            dir.clearFocus();
            return;
        }
        if (actual.w != null && actual.w.canGoBack()) {
            actual.w.goBack();
            return;
        }
        if (actual.w != null) {
            if (pestanas.size() > 1) {
                cierra(actual);
                return;
            }
            actual.destruye();
            actual.url = actual.pagina = actual.titulo = "";
            actual.quitados.set(0);
            enseña();
            return;
        }
        if (priv()) finishAndRemoveTask();
        else moveTaskToBack(true);
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (actual != null && actual.w != null && completa == null) actual.w.onPause();
        CookieManager.getInstance().flush();
        if (priv()) return;
        StringBuilder s = new StringBuilder();
        int c = 0,
            n = 0;
        for (Pestana p : pestanas)
            if (!p.url.isEmpty()) {
                if (p == actual) c = n;
                s.append(p.url).append('\n');
                n++;
            }
        Datos.ajustes.edit().putString("sesion", s.toString()).putInt("cual", c).apply();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (actual != null && actual.w != null) actual.w.onResume();
    }

    @Override
    protected void onDestroy() {
        for (Pestana p : pestanas) p.destruye();
        super.onDestroy();
        // Al cerrar incógnito se borra todo y se acaba su proceso: no queda nada ni en memoria.
        if (priv() && isFinishing()) {
            WebStorage.getInstance().deleteAllData();
            CookieManager.getInstance().removeAllCookies(x -> {
                Programa.borra(new java.io.File(getDataDir(), "app_webview_privada"));
                android.os.Process.killProcess(android.os.Process.myPid());
            });
        }
    }
}
