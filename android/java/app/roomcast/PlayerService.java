package app.roomcast;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.media.AudioManager;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.util.Map;
import java.util.UUID;

/** Il telefono come cassa: tiene acceso il motore audio (snapclient) anche a schermo spento. */
public class PlayerService extends Service {
    static final String STOP = "app.roomcast.STOP";
    static volatile boolean running;

    private Thread worker;
    private volatile Process process;
    private volatile boolean wanted;
    private PowerManager.WakeLock wake;
    private WifiManager.WifiLock wifi;

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        SharedPreferences prefs = getSharedPreferences("roomcast", MODE_PRIVATE);
        String host = prefs.getString("server", "");
        if ((intent != null && STOP.equals(intent.getAction())) || host.isEmpty()) {
            stopSelf();
            return START_NOT_STICKY;
        }
        Notification notification = notification();
        if (Build.VERSION.SDK_INT >= 29) startForeground(1, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        else startForeground(1, notification);
        halt();
        acquire();
        wanted = true;
        running = true;
        worker = new Thread(() -> loop(host, id(prefs)));
        worker.start();
        return START_STICKY;
    }

    private static String id(SharedPreferences prefs) {
        String id = prefs.getString("hostId", null);
        if (id == null) {
            id = UUID.randomUUID().toString();
            prefs.edit().putString("hostId", id).apply();
        }
        return id;
    }

    /** Se il motore si ferma (rete persa, server riavviato) riparte dopo qualche secondo. */
    private void loop(String host, String hostId) {
        AudioManager audio = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
        String rate = audio.getProperty(AudioManager.PROPERTY_OUTPUT_SAMPLE_RATE);
        String frames = audio.getProperty(AudioManager.PROPERTY_OUTPUT_FRAMES_PER_BUFFER);
        Thread me = Thread.currentThread();
        while (wanted && me == worker) {
            try {
                ProcessBuilder pb = new ProcessBuilder(getApplicationInfo().nativeLibraryDir + "/libsnapclient.so",
                        "-h", host, "-p", "1704", "--hostID", hostId, "--player", "oboe", "--sampleformat", "*:16:*")
                        .redirectErrorStream(true);
                Map<String, String> env = pb.environment();
                if (rate != null) env.put("SAMPLE_RATE", rate);
                if (frames != null) env.put("FRAMES_PER_BUFFER", frames);
                Process p = pb.start();
                process = p;
                if (!wanted || me != worker) p.destroy();
                try (BufferedReader out = new BufferedReader(new InputStreamReader(p.getInputStream()))) {
                    while (out.readLine() != null) {
                        // va letto, altrimenti il processo si blocca
                    }
                }
                p.waitFor();
                Thread.sleep(4000);
            } catch (IOException e) {
                try {
                    Thread.sleep(8000);
                } catch (InterruptedException stop) {
                    return;
                }
            } catch (InterruptedException stop) {
                return;
            }
        }
    }

    private Notification notification() {
        NotificationManager manager = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26)
            manager.createNotificationChannel(new NotificationChannel("audio", getString(R.string.channel), NotificationManager.IMPORTANCE_LOW));
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class), PendingIntent.FLAG_IMMUTABLE);
        PendingIntent stop = PendingIntent.getService(this, 1, new Intent(this, PlayerService.class).setAction(STOP), PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(this, "audio") : new Notification.Builder(this);
        return b.setContentTitle("RoomCast").setContentText(getString(R.string.playing)).setSmallIcon(R.drawable.note)
                .setContentIntent(open).setOngoing(true)
                .addAction(new Notification.Action.Builder(null, getString(R.string.stop), stop).build()).build();
    }

    private void acquire() {
        if (wake == null) {
            wake = ((PowerManager) getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "roomcast:audio");
            wake.setReferenceCounted(false);
            wifi = ((WifiManager) getApplicationContext().getSystemService(WIFI_SERVICE)).createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "roomcast:audio");
            wifi.setReferenceCounted(false);
        }
        wake.acquire();
        wifi.acquire();
    }

    private void halt() {
        wanted = false;
        if (worker != null) worker.interrupt();
        worker = null;
        Process p = process;
        if (p != null) p.destroy();
        process = null;
    }

    @Override
    public void onDestroy() {
        halt();
        running = false;
        if (wake != null) {
            wake.release();
            wifi.release();
        }
    }
}
