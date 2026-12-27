package app.roomcast;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

/** Ricerca del server, telecomando (la pagina RoomCast) e pulsante per far suonare il telefono. */
public class MainActivity extends Activity {
    private static final int BG = Color.parseColor("#0F1115"), CARD = Color.parseColor("#181B21"),
            ACCENT = Color.parseColor("#E0AC4C"), TEXT = Color.parseColor("#ECEEF2"), MUTED = Color.parseColor("#98A1B0");
    private SharedPreferences prefs;
    private WebView web;
    private Button play;
    private int generation;
    private Help help;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = getSharedPreferences("roomcast", MODE_PRIVATE);
        getWindow().setStatusBarColor(BG);
        getWindow().setNavigationBarColor(BG);
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
            requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, 1);
        if (prefs.getString("server", "").isEmpty()) showSearch();
        else showHome();
    }

    private int dp(int v) {
        return Math.round(v * getResources().getDisplayMetrics().density);
    }

    private TextView text(String s, int size, int color) {
        TextView t = new TextView(this);
        t.setText(s);
        t.setTextSize(size);
        t.setTextColor(color);
        t.setPadding(0, dp(8), 0, dp(8));
        return t;
    }

    private Button button(String label, boolean primary) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setTextColor(primary ? Color.parseColor("#1B1405") : TEXT);
        b.setBackgroundTintList(android.content.res.ColorStateList.valueOf(primary ? ACCENT : CARD));
        return b;
    }

    private LinearLayout column() {
        LinearLayout l = new LinearLayout(this);
        l.setOrientation(LinearLayout.VERTICAL);
        l.setBackgroundColor(BG);
        l.setFitsSystemWindows(true);
        return l;
    }

    private void showSearch() {
        int mine = ++generation;
        web = null;
        help = null;
        LinearLayout root = column();
        root.setPadding(dp(24), dp(24), dp(24), dp(24));
        root.setGravity(Gravity.CENTER_HORIZONTAL);
        TextView title = text(getString(R.string.searching), 22, TEXT);
        LinearLayout list = column();
        TextView hint = text(getString(R.string.same_network), 14, MUTED);
        EditText manual = new EditText(this);
        manual.setHint(R.string.manual);
        manual.setHintTextColor(MUTED);
        manual.setTextColor(TEXT);
        manual.setSingleLine();
        manual.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        Button connect = button(getString(R.string.connect), true);
        connect.setOnClickListener(v -> {
            String host = manual.getText().toString().trim();
            if (!host.matches("[A-Za-z0-9.\\-]{1,100}")) return;
            new Thread(() -> {
                boolean roomcast = Discovery.isRoomCast(host);
                runOnUiThread(() -> use(host, roomcast));
            }).start();
        });
        Button again = button(getString(R.string.retry), false);
        again.setOnClickListener(v -> showSearch());
        root.addView(title);
        root.addView(hint);
        root.addView(list, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        root.addView(manual, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        root.addView(connect);
        root.addView(again);
        Button trouble = button(getString(R.string.trouble), false);
        trouble.setOnClickListener(v -> {
            generation++;   // la ricerca in corso non deve più toccare lo schermo
            String typed = manual.getText().toString().trim();
            help = new Help(this, typed.isEmpty() ? prefs.getString("server", "") : typed, new Help.Done() {
                @Override
                public void close() {
                    showSearch();
                }

                @Override
                public void use(String host) {
                    MainActivity.this.use(host, true);
                }
            });
        });
        root.addView(trouble);
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(BG);
        scroll.setFillViewport(true);
        scroll.addView(root);
        setContentView(scroll);
        new Thread(() -> {
            Discovery.scan((host, roomcast) -> runOnUiThread(() -> {
                if (mine != generation) return;
                Button b = button((roomcast ? "RoomCast · " : "Snapcast · ") + host, roomcast);
                b.setOnClickListener(v -> use(host, roomcast));
                list.addView(b, roomcast ? 0 : list.getChildCount());
            }));
            runOnUiThread(() -> {
                if (mine == generation && list.getChildCount() == 0) {
                    title.setText(R.string.not_found);
                    String ip = Discovery.myAddresses();
                    hint.setText(ip.isEmpty() ? getString(R.string.same_network) : getString(R.string.my_address, ip));
                }
            });
        }).start();
    }

    private void use(String host, boolean roomcast) {
        boolean wasPlaying = PlayerService.running;
        prefs.edit().putString("server", host).putBoolean("roomcast", roomcast).apply();
        showHome();
        if (wasPlaying) setPlaying(true);
    }

    private void showHome() {
        generation++;
        help = null;
        String host = prefs.getString("server", "");
        LinearLayout root = column();
        web = null;
        if (prefs.getBoolean("roomcast", false)) {
            web = new WebView(this);
            web.setBackgroundColor(BG);
            web.getSettings().setJavaScriptEnabled(true);
            web.getSettings().setDomStorageEnabled(true);   // qui la pagina ricorda la password
            web.setWebChromeClient(new WebChromeClient());  // finestre di conferma e di testo
            web.setWebViewClient(new WebViewClient() {
                @Override
                public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                    return !host.equals(request.getUrl().getHost());   // la pagina resta sul server
                }

                @Override
                public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                    if (request.isForMainFrame())
                        view.loadData("<body style='background:#0F1115;color:#ECEEF2;font:18px sans-serif;padding:24px'>"
                                + android.text.TextUtils.htmlEncode(getString(R.string.unreachable)) + "</body>", "text/html; charset=utf-8", null);
                }
            });
            web.loadUrl("http://" + host + ":8780/");
            root.addView(web, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        } else {
            TextView note = text(getString(R.string.snapcast_only), 16, MUTED);
            note.setPadding(dp(24), dp(24), dp(24), dp(24));
            root.addView(note, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));
        }
        LinearLayout bar = new LinearLayout(this);
        bar.setPadding(dp(12), dp(8), dp(12), dp(8));
        play = button("", true);
        play.setOnClickListener(v -> setPlaying(!PlayerService.running));
        Button change = button(getString(R.string.change), false);
        change.setOnClickListener(v -> showSearch());
        bar.addView(play, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        bar.addView(change);
        root.addView(bar);
        setContentView(root);
        label(PlayerService.running);
        if (!prefs.getBoolean("roomcast", false)) recheck(host);
    }

    /** Un server segnato "solo Snapcast" si ricontrolla: RoomCast può essere stato installato o essere in riavvio. */
    private void recheck(String host) {
        int mine = generation;
        new Thread(() -> {
            if (!Discovery.isRoomCast(host)) return;
            runOnUiThread(() -> {
                if (mine != generation) return;
                prefs.edit().putBoolean("roomcast", true).apply();
                showHome();
            });
        }).start();
    }

    private void setPlaying(boolean on) {
        Intent intent = new Intent(this, PlayerService.class);
        if (!on) stopService(intent);
        else if (Build.VERSION.SDK_INT >= 26) startForegroundService(intent);
        else startService(intent);
        label(on);
    }

    private void label(boolean on) {
        if (play != null) play.setText(on ? R.string.stop : R.string.play);
    }

    @Override
    protected void onResume() {
        super.onResume();
        label(PlayerService.running);
        if (web == null && !prefs.getString("server", "").isEmpty() && !prefs.getBoolean("roomcast", false))
            recheck(prefs.getString("server", ""));
        // anche al ritorno nell'app: un aggiornamento obbligatorio ricompare finché non è installato
        Updater.check(this);
    }

    @Override
    public void onBackPressed() {
        if (help != null) help.back();
        else if (web == null && !prefs.getString("server", "").isEmpty()) showHome();
        else moveTaskToBack(true);
    }
}
