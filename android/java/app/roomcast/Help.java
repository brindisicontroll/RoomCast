package app.roomcast;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Build;
import android.text.InputType;
import android.util.Base64;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.io.IOException;
import java.net.HttpURLConnection;
import java.net.InetSocketAddress;
import java.net.Socket;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** "Non trovo il server?": una cosa da controllare per volta. */
final class Help {
    interface Done {
        void close();
        void use(String host);
    }

    private static final String RESTART = "sudo systemctl restart snapserver";
    private static final int STEPS = 5;
    private static final int GOOD = Color.parseColor("#5DBF93"), BAD = Color.parseColor("#F07575"),
            WARN = Color.parseColor("#E0AC4C"), TEXT = Color.parseColor("#ECEEF2"), MUTED = Color.parseColor("#98A1B0");

    private final MainActivity activity;
    private final Done done;
    private final boolean it = Locale.getDefault().getLanguage().equals("it");
    private final StringBuilder log = new StringBuilder();
    private String address;
    private String password = "";
    private int step;
    private LinearLayout body;

    Help(MainActivity activity, String server, Done done) {
        this.activity = activity;
        this.address = server;
        this.done = done;
        show(0);
    }

    void back() {
        if (step == 0) done.close();
        else show(step - 1);
    }

    private String l(String a, String b) {
        return it ? a : b;
    }

    private int dp(int v) {
        return Math.round(v * activity.getResources().getDisplayMetrics().density);
    }

    private TextView say(String s, int color) {
        TextView t = new TextView(activity);
        t.setText(s);
        t.setTextSize(16);
        t.setTextColor(color);
        t.setPadding(0, dp(8), 0, dp(8));
        body.addView(t);
        return t;
    }

    private Button button(String label, Runnable click) {
        Button b = new Button(activity);
        b.setText(label);
        b.setAllCaps(false);
        b.setOnClickListener(v -> click.run());
        body.addView(b);
        return b;
    }

    private void show(int to) {
        step = Math.max(0, Math.min(to, STEPS - 1));
        body = new LinearLayout(activity);
        body.setOrientation(LinearLayout.VERTICAL);
        body.setPadding(dp(24), dp(24), dp(24), dp(24));
        say(l("Controllo " + (step + 1) + " di " + STEPS, "Check " + (step + 1) + " of " + STEPS), MUTED);
        if (step == 0) network();
        else if (step == 1) guests();
        else if (step == 2) test();
        else if (step == 3) serverOn();
        else firewall();
        if (step < STEPS - 1) button(l("Avanti", "Next"), () -> show(step + 1));
        if (step > 0) button(l("Indietro", "Back"), this::back);
        button(l("Copia diagnostica", "Copy diagnostics"), () -> copy(report()));
        button(l("Chiudi", "Close"), done::close);
        ScrollView scroll = new ScrollView(activity);
        scroll.setBackgroundColor(Color.parseColor("#0F1115"));
        scroll.setFitsSystemWindows(true);
        scroll.addView(body);
        activity.setContentView(scroll);
    }

    private void title(String s) {
        say(s, TEXT).setTextSize(24);
    }

    private static String subnet(String ip) {
        return ip.matches("(\\d{1,3}\\.){3}\\d{1,3}") ? ip.substring(0, ip.lastIndexOf('.')) : null;
    }

    private void network() {
        title(l("Sono sulla stessa rete?", "Are they on the same network?"));
        say(l("Il telefono e il server devono stare sullo stesso router.", "The phone and the server must be on the same router."), TEXT);
        String mine = Discovery.myAddresses();
        say(mine.isEmpty() ? l("Il telefono non risulta collegato a una rete di casa. Accendi il Wi-Fi.", "The phone does not seem to be on a home network. Turn on Wi-Fi.")
                : l("Indirizzo di questo telefono: ", "This phone's address: ") + mine, TEXT);
        String theirs = subnet(address);
        boolean same = false;
        String first = null;
        for (String ip : mine.split(", ")) {
            String s = subnet(ip);
            if (s == null) continue;
            if (first == null) first = s;
            if (s.equals(theirs)) same = true;
        }
        if (theirs == null || first == null)
            say(l("Gli indirizzi dei due devono iniziare allo stesso modo, per esempio 192.168.1.", "Both addresses should start the same way, for example 192.168.1."), MUTED);
        else if (same) say(l("Il server (" + address + ") sembra sulla stessa rete.", "The server (" + address + ") seems to be on the same network."), GOOD);
        else say(l("Il telefono è su " + first + ".x, il server su " + address + ": sembrano reti diverse. Collega entrambi allo stesso router.",
                    "The phone is on " + first + ".x, the server on " + address + ": they look like different networks. Connect both to the same router."), BAD);
        button(l("Riprova", "Retry"), () -> show(step));
    }

    private void guests() {
        title(l("Rete ospiti, ripetitore o VPN?", "Guest network, repeater or VPN?"));
        say(l("Spegni la VPN sul telefono.", "Turn off the VPN on the phone."), TEXT);
        say(l("Non usare la rete ospiti.", "Do not use the guest network."), TEXT);
        say(l("Con un ripetitore che crea una rete separata, collegati al router principale.", "If a repeater creates a separate network, connect to the main router."), TEXT);
        button(l("Fatto, prova l'indirizzo", "Done, test the address"), () -> show(2));
    }

    private EditText field(String value, String hint, int type) {
        EditText e = new EditText(activity);
        e.setText(value);
        e.setHint(hint);
        e.setHintTextColor(MUTED);
        e.setTextColor(TEXT);
        e.setInputType(type);
        body.addView(e, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        return e;
    }

    private void test() {
        title(l("Prova l'indirizzo del server", "Test the server address"));
        say(l("Lo trovi nel tuo router, tra i dispositivi collegati.", "Your router lists it among connected devices."), TEXT);
        EditText host = field(address, "192.168.1.10", InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        EditText pw = field(password, l("Password, se il server ne ha una", "Password, if the server has one"),
                InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        say(l("La password viaggia senza cifratura nella tua rete di casa: usala solo su una rete di cui ti fidi.", "The password travels unencrypted on your home network: only use it on a network you trust."), MUTED).setTextSize(12);
        Button go = button(l("Prova", "Test"), () -> { });
        TextView result = say("", MUTED);
        Button use = button(l("Usa questo server", "Use this server"), () -> done.use(address));
        use.setVisibility(android.view.View.GONE);
        go.setOnClickListener(v -> {
            address = host.getText().toString().trim();
            password = pw.getText().toString();
            if (!address.matches("[A-Za-z0-9.\\-]{1,100}")) {
                result.setText(l("Scrivi solo l'indirizzo, per esempio 192.168.1.10.", "Type only the address, for example 192.168.1.10."));
                return;
            }
            go.setEnabled(false);
            use.setVisibility(android.view.View.GONE);
            result.setTextColor(MUTED);
            result.setText(l("Provo…", "Testing…"));
            String h = address, p = password;
            new Thread(() -> {
                int r = probe(h, p);
                activity.runOnUiThread(() -> {
                    String[] codes = {"NoAnswer", "NeedsPassword", "WrongPassword", "SnapcastDown", "Ok"};
                    log.append('\n').append(new SimpleDateFormat("HH:mm:ss", Locale.US).format(new Date()))
                            .append(' ').append(h).append(": ").append(codes[r]);
                    String[] words = {
                            l("Non risponde. Controlla l'indirizzo e che il server sia acceso.", "No answer. Check the address and that the server is on."),
                            l("Il server risponde. Scrivi la password e premi di nuovo Prova.", "The server answers. Type the password and press Test again."),
                            l("Il server risponde, ma la password è sbagliata.", "The server answers, but the password is wrong."),
                            l("Il server risponde, ma Snapcast (il programma che manda l'audio) è fermo. Vai avanti.", "The server answers, but Snapcast (the program that sends the audio) is stopped. Go on."),
                            l("Raggiungibile: il server risponde.", "Reachable: the server answers.")};
                    result.setText(words[r]);
                    result.setTextColor(r == 4 ? GOOD : BAD);
                    use.setVisibility(r == 4 ? android.view.View.VISIBLE : android.view.View.GONE);
                    go.setEnabled(true);
                });
            }).start();
        });
    }

    /** 0 non risponde, 1 serve la password, 2 password errata, 3 Snapcast fermo, 4 tutto bene. */
    private static int probe(String host, String password) {
        if (!Discovery.isRoomCast(host)) return 0;
        try {
            HttpURLConnection c = (HttpURLConnection) new URL("http://" + host + ":8780/api/state").openConnection();
            c.setConnectTimeout(3000);
            c.setReadTimeout(5000);
            if (!password.isEmpty())
                c.setRequestProperty("X-RoomCast-Password", Base64.encodeToString(password.getBytes("UTF-8"), Base64.NO_WRAP));
            int code = c.getResponseCode();
            c.disconnect();
            if (code == 401) return password.isEmpty() ? 1 : 2;
        } catch (IOException e) {
            return 0;
        }
        try (Socket s = new Socket()) {
            s.connect(new InetSocketAddress(host, 1705), 3000);
            return 4;
        } catch (IOException e) {
            return 3;
        }
    }

    private void serverOn() {
        title(l("Il server è acceso?", "Is the server on?"));
        say(l("Controlla che il computer del server sia alimentato e collegato alla rete.", "Check the server computer is powered and on the network."), TEXT);
        say(l("Se Snapcast è fermo, esegui questo comando sul server:", "If Snapcast is stopped, run this command on the server:"), TEXT);
        TextView command = say(RESTART, TEXT);
        command.setTypeface(Typeface.MONOSPACE);
        command.setTextIsSelectable(true);
        button(l("Copia il comando", "Copy the command"), () -> copy(RESTART));
        say(l("Non riavviarlo mentre qualcuno sta ascoltando: la musica si interrompe.", "Do not restart it while someone is listening: the music stops."), WARN);
        button(l("Riprova", "Retry"), () -> show(2));
    }

    private void firewall() {
        title(l("C'è un firewall?", "Is there a firewall?"));
        say(l("Sul server lascia aperte le porte 8780, 1704 e 1705 per la rete di casa.", "On the server, keep ports 8780, 1704 and 1705 open to your home network."), TEXT);
        say(l("Non aprire queste porte verso internet.", "Do not open these ports to the internet."), TEXT);
        button(l("Apri la guida", "Open the guide"), () -> activity.startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(
                it ? "https://roomcast.brindisicontroll.eu/docs/problemi" : "https://roomcast.brindisicontroll.eu/en/docs/troubleshooting"))));
        button(l("Riprova", "Retry"), () -> show(2));
    }

    private void copy(String text) {
        ((ClipboardManager) activity.getSystemService(Context.CLIPBOARD_SERVICE)).setPrimaryClip(ClipData.newPlainText("RoomCast", text));
        android.widget.Toast.makeText(activity, l("Copiato", "Copied"), android.widget.Toast.LENGTH_SHORT).show();
    }

    /** Solo versione, sistema, indirizzi locali ed esiti: mai la password. */
    private String report() {
        String version = "?";
        try {
            version = activity.getPackageManager().getPackageInfo(activity.getPackageName(), 0).versionName;
        } catch (android.content.pm.PackageManager.NameNotFoundException ignored) {
        }
        return "RoomCast " + version + "\nAndroid " + Build.VERSION.RELEASE + "\n"
                + l("Questo dispositivo: ", "This device: ") + Discovery.myAddresses()
                + "\nServer: " + (address.matches("[A-Za-z0-9.\\-]{1,100}") ? address : "-") + log;
    }
}
