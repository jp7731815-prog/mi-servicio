package mx.misapps;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.Timestamp;
import com.google.firebase.auth.FirebaseAuth;
import com.google.firebase.firestore.DocumentReference;
import com.google.firebase.firestore.DocumentSnapshot;
import com.google.firebase.firestore.FirebaseFirestore;
import com.google.firebase.firestore.ListenerRegistration;
import com.google.firebase.firestore.Query;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONObject;

/** Escucha el rol y los mensajes de la iglesia para avisar al momento, aunque la app esté cerrada. */
public class Enlace extends Service {
    private final List<ListenerRegistration> oidos = new ArrayList<>();
    private String escuchando = "";

    private static SharedPreferences notas(Context c) { return c.getSharedPreferences("enlace", MODE_PRIVATE); }

    /** Al reiniciar el celular o actualizar la app. */
    static void volver(Context c) {
        try { if (!notas(c).getString("conf", "").isEmpty()) c.startForegroundService(new Intent(c, Enlace.class)); }
        catch (Exception e) { /* arranca al abrir la app */ }
    }

    @Override public IBinder onBind(Intent i) { return null; }

    private PendingIntent abrir() {
        return PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP), PendingIntent.FLAG_IMMUTABLE);
    }

    @Override public int onStartCommand(Intent i, int f, int id) {
        NotificationManager m = getSystemService(NotificationManager.class);
        m.createNotificationChannel(new NotificationChannel("fijo", "Conexión", NotificationManager.IMPORTANCE_MIN));
        m.createNotificationChannel(new NotificationChannel("mensajes", "Mensajes", NotificationManager.IMPORTANCE_HIGH));
        Notification n = new Notification.Builder(this, "fijo").setSmallIcon(android.R.drawable.stat_notify_chat)
            .setContentTitle("Plantío de Jehová").setContentText("Lista para recibir avisos").setContentIntent(abrir()).setOngoing(true).build();
        try {
            if (Build.VERSION.SDK_INT >= 34) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_REMOTE_MESSAGING);
            else startForeground(1, n);
            return empezar(i == null ? null : i.getStringExtra("conf")) ? START_STICKY : termina();
        } catch (Exception e) { return termina(); }
    }

    private int termina() { calla(); stopForeground(STOP_FOREGROUND_REMOVE); stopSelf(); return START_NOT_STICKY; }

    private void calla() { for (ListenerRegistration o : oidos) o.remove(); oidos.clear(); escuchando = ""; }

    /** conf: {cod, e, k, sil, uid, api, p}. La cuenta e/k es una al azar que hizo la app, no la del encargado. */
    private boolean empezar(String conf) throws Exception {
        if (conf != null) notas(this).edit().putString("conf", conf.length() > 2 ? conf : "").apply();
        String g = notas(this).getString("conf", "");
        if (g.isEmpty()) return false;
        JSONObject c = new JSONObject(g);
        if (FirebaseApp.getApps(this).isEmpty()) {
            FirebaseApp.initializeApp(this, new FirebaseOptions.Builder().setApiKey(c.getString("api")).setProjectId(c.getString("p"))
                .setApplicationId("1:470732808623:android:da08fdb23c42d692c58f5a").build());
            String local = c.optString("local"); // pruebas
            if (!local.isEmpty()) { FirebaseAuth.getInstance().useEmulator(local, 9099); FirebaseFirestore.getInstance().useEmulator(local, 8080); }
        }
        FirebaseAuth a = FirebaseAuth.getInstance();
        if (a.getCurrentUser() != null && a.getCurrentUser().getUid().equals(c.getString("sil"))) oye(c);
        else a.signInWithEmailAndPassword(c.getString("e"), c.getString("k")).addOnCompleteListener(r -> { if (r.isSuccessful()) oye(c); else termina(); });
        return true;
    }

    private void oye(JSONObject c) {
        String cod = c.optString("cod"), sil = c.optString("sil"), uid = c.optString("uid");
        if (escuchando.equals(cod + uid)) return;
        calla();
        escuchando = cod + uid;
        if (!cod.equals(notas(this).getString("cod", ""))) // iglesia nueva: no avisar de mensajes viejos
            notas(this).edit().putString("cod", cod).putLong("ult", System.currentTimeMillis()).apply();
        DocumentReference f = FirebaseFirestore.getInstance().collection("iglesias").document(cod);
        oidos.add(f.addSnapshotListener((d, e) -> {
            if (d == null || !d.exists() || d.getMetadata().isFromCache() || MainActivity.enPantalla) return; // abierta, se actualiza sola
            String t = d.getString("datos");
            if (t != null) try { Nube.procesar(this, t); } catch (Exception x) { /* rol mal escrito */ }
        }));
        oidos.add(f.collection("mensajes").orderBy("s", Query.Direction.DESCENDING).limit(10).addSnapshotListener((q, e) -> {
            if (q == null) return;
            List<DocumentSnapshot> l = q.getDocuments();
            long ult = notas(this).getLong("ult", 0), max = ult;
            for (int i = l.size() - 1; i >= 0; i--) {
                DocumentSnapshot d = l.get(i);
                Timestamp s = d.getTimestamp("s");
                String de = d.getString("d");
                if (s == null || s.toDate().getTime() <= ult) continue;
                max = Math.max(max, s.toDate().getTime());
                if (!MainActivity.enPantalla && !sil.equals(de) && !uid.equals(de)) avisa(d, s.toDate().getTime());
            }
            if (max > ult) notas(this).edit().putLong("ult", max).apply();
        }));
    }

    private void avisa(DocumentSnapshot d, long ms) {
        String t = d.getString("t"), n = d.getString("n");
        if (Boolean.TRUE.equals(d.getBoolean("j"))) n += " (encargado)";
        getSystemService(NotificationManager.class).notify(d.getId().hashCode(), new Notification.Builder(this, "mensajes").setSmallIcon(android.R.drawable.stat_notify_chat)
            .setContentTitle(n).setContentText(t).setStyle(new Notification.BigTextStyle().bigText(t)).setWhen(ms).setShowWhen(true)
            .setCategory(Notification.CATEGORY_MESSAGE).setContentIntent(abrir()).setAutoCancel(true).build());
    }

    @Override public void onDestroy() { calla(); super.onDestroy(); }
}
