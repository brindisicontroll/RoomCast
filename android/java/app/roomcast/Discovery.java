package app.roomcast;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.Socket;
import java.net.URL;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/** Cerca il server sulla rete di casa: RoomCast (8780) oppure solo Snapcast (1704). */
final class Discovery {
    interface Listener { void found(String address, boolean roomcast); }

    static boolean open(String host, int port, int timeout) {
        try (Socket s = new Socket()) {
            s.connect(new InetSocketAddress(host, port), timeout);
            return true;
        } catch (IOException e) {
            return false;
        }
    }

    static boolean isRoomCast(String host) {
        try {
            HttpURLConnection c = (HttpURLConnection) new URL("http://" + host + ":8780/api/hello").openConnection();
            c.setConnectTimeout(1500);
            c.setReadTimeout(2000);
            try (BufferedReader r = new BufferedReader(new InputStreamReader(c.getInputStream()))) {
                String line = r.readLine();
                return line != null && line.contains("\"roomcast\"");
            }
        } catch (IOException e) {
            return false;
        }
    }

    /** Blocca fino alla fine della scansione: chiamare da un thread di lavoro. */
    static String myAddresses() {
        List<String> out = new ArrayList<>();
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!n.isUp() || n.isLoopback()) continue;
                for (InetAddress a : Collections.list(n.getInetAddresses()))
                    if (a instanceof Inet4Address && a.isSiteLocalAddress()) out.add(a.getHostAddress());
            }
        } catch (IOException ignored) {
        }
        return String.join(", ", out);
    }

    static void scan(Listener listener) {
        Set<String> bases = new LinkedHashSet<>();
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!n.isUp() || n.isLoopback()) continue;
                for (InetAddress a : Collections.list(n.getInetAddresses())) {
                    if (a instanceof Inet4Address && a.isSiteLocalAddress()) {
                        String ip = a.getHostAddress();
                        bases.add(ip.substring(0, ip.lastIndexOf('.') + 1));
                    }
                }
            }
        } catch (IOException ignored) {
            return;
        }
        ExecutorService pool = Executors.newFixedThreadPool(64);
        List<String> hosts = new ArrayList<>();
        for (String base : bases) for (int i = 1; i < 255; i++) hosts.add(base + i);
        for (String host : hosts) {
            pool.execute(() -> {
                if (open(host, 8780, 600) && isRoomCast(host)) listener.found(host, true);
                // c'è Snapcast: prima di dire "senza RoomCast" si richiede con calma, il Wi-Fi può essere lento
                else if (open(host, 1704, 600)) listener.found(host, isRoomCast(host));
            });
        }
        pool.shutdown();
        try {
            pool.awaitTermination(30, TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
