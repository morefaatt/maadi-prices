package com.instinct.maadiprices;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.widget.Toast;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends Activity {

    /** Public dataset URLs, gzipped first: 2 MB instead of 12 MB over a phone connection.
     *  Empty REMOTE_URL means the app runs on its bundled copy only. */
    private static final String REMOTE_GZ = "https://raw.githubusercontent.com/morefaatt/maadi-prices/main/data/data.json.gz";
    private static final String REMOTE_URL = "https://raw.githubusercontent.com/morefaatt/maadi-prices/main/data/data.json";

    private static final String ORIGIN = "https://appassets.local/";
    private static final String CACHE_FILE = "dataset.json";
    private static final long STALE_AFTER_MS = 36L * 60L * 60L * 1000L;
    /** Below this the file is a truncated download, not a dataset. */
    private static final int MIN_DATASET_BYTES = 500000;

    private WebView web;
    private volatile boolean refreshed = false;
    /** Set by the page: true when a category or a search is open, so Back should
     *  close that first instead of leaving the app. The page owns the truth; the
     *  activity only asks it. */
    private volatile boolean pageCanGoBack = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setSupportZoom(false);
        // A plain chrome client: without one, a page that opens a window or shows a
        // dialog has nowhere to go, and some WebView builds throw on that path.
        web.setWebChromeClient(new WebChromeClient());
        // A tiny bridge so Back can mean "close what is open" without depending on
        // WebView history, which the page's own pushState does not always reach.
        web.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void setPageBack(boolean on) {
                pageCanGoBack = on;
            }
        }, "MPAndroid");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                try {
                    return serve(request.getUrl().getPath());
                } catch (Throwable t) {
                    return null;
                }
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return openExternally(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return openExternally(parseUrl(url));
            }

            @Override
            public void onReceivedError(WebView view, int errorCode, String description, String failingUrl) {
                // Never let a failed navigation take the app down; the page stays as it was.
                if (failingUrl != null && failingUrl.startsWith(ORIGIN)) {
                    say(getString(R.string.load_failed));
                }
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                try {
                    if (!refreshed) {
                        refreshed = true;
                        if (REMOTE_URL.length() > 0) fetchRemote();
                    }
                } catch (Throwable ignored) {
                }
            }
        });
        setContentView(web);
        web.loadUrl(ORIGIN + "index.html");
    }

    private WebResourceResponse serve(String path) {
        try {
            if (path == null) return null;
            if (path.equals("/") || path.equals("/index.html")) {
                return asset("index.html", "text/html");
            }
            if (path.equals("/app.js")) {
                return asset("app.js", "application/javascript");
            }
            if (path.equals("/data.json")) {
                return dataResponse();
            }
        } catch (Exception ignored) {
        }
        return null;
    }

    private WebResourceResponse asset(String name, String mime) throws Exception {
        InputStream in = getAssets().open(name);
        return new WebResourceResponse(mime, "utf-8", in);
    }

    private WebResourceResponse dataResponse() throws Exception {
        Map<String, String> headers = new HashMap<String, String>();
        File cache = new File(getFilesDir(), CACHE_FILE);
        boolean haveCache = cache.exists() && cache.length() > MIN_DATASET_BYTES;
        boolean haveBundle = true;
        String cacheStamp = haveCache ? readStamp(new FileInputStream(cache)) : "";
        String bundleStamp = readStamp(getAssets().open("data.json"));
        // The bundled copy is baked in at install time. An old cache left over from a
        // previous version must never hide a newer dataset that is already on the phone,
        // so serve whichever of the two is newer.
        boolean useCache = haveCache && (bundleStamp.length() == 0 || cacheStamp.compareTo(bundleStamp) >= 0);
        InputStream in;
        if (useCache) {
            in = new FileInputStream(cache);
            long ageMs = System.currentTimeMillis() - cache.lastModified();
            headers.put("X-Data-Source", "cache");
            headers.put("X-Data-Age", String.valueOf(ageMs / 1000L));
            headers.put("X-Data-Stale", ageMs > STALE_AFTER_MS ? "1" : "0");
        } else {
            in = getAssets().open("data.json");
            headers.put("X-Data-Source", "bundle");
            headers.put("X-Data-Age", "-1");
            headers.put("X-Data-Stale", "1");
        }
        WebResourceResponse r = new WebResourceResponse("application/json", "utf-8", in);
        r.setResponseHeaders(headers);
        return r;
    }

    /** The "read" stamp at the head of the dataset, as a sortable yyyyMMddHHmm key. */
    private static String readStamp(InputStream in) {
        try {
            byte[] buf = new byte[512];
            int n = in.read(buf);
            if (n <= 0) return "";
            String head = new String(buf, 0, n, "UTF-8");
            int i = head.indexOf("\"read\":\"");
            if (i < 0) return "";
            int j = head.indexOf('"', i + 8);
            if (j < 0) return "";
            return stampKey(head.substring(i + 8, j));
        } catch (Exception e) {
            return "";
        } finally {
            try { in.close(); } catch (Exception ignored) { }
        }
    }

    /** "31 Dec 2026, 12:11" -> "202612311211", so two datasets can be ordered. */
    private static String stampKey(String stamp) {
        try {
            String[] months = {"Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"};
            String[] parts = stamp.replace(",", "").replace(":", " ").trim().split("\\s+");
            if (parts.length < 5) return "";
            int day = Integer.parseInt(parts[0]);
            int month = 0;
            for (int k = 0; k < months.length; k++) if (months[k].equalsIgnoreCase(parts[1])) month = k + 1;
            if (month == 0) return "";
            String hh = parts[3].length() == 1 ? "0" + parts[3] : parts[3];
            String mm = parts[4].length() == 1 ? "0" + parts[4] : parts[4];
            return String.format("%04d%02d%02d%s%s", Integer.parseInt(parts[2]), month, day, hh, mm);
        } catch (Exception e) {
            return "";
        }
    }

    private void fetchRemote() {
        new Thread(new Runnable() {
            @Override public void run() {
                File cache = new File(getFilesDir(), CACHE_FILE);
                String haveStamp = cache.exists() && cache.length() > MIN_DATASET_BYTES
                        ? readStamp(quiet(cache)) : "";
                File tmp = new File(getFilesDir(), CACHE_FILE + ".part");
                boolean got = false;
                if (REMOTE_GZ.length() > 0) got = download(REMOTE_GZ, tmp, true);
                if (!got && REMOTE_URL.length() > 0) got = download(REMOTE_URL, tmp, false);
                if (!got) return;
                String newStamp = readStamp(quiet(tmp));
                if (newStamp.length() == 0) { tmp.delete(); return; }
                if (haveStamp.length() > 0 && newStamp.compareTo(haveStamp) <= 0) {
                    // Same dataset or older than what we already hold: nothing to do.
                    tmp.delete();
                    return;
                }
                if (!tmp.renameTo(cache)) { tmp.delete(); return; }
                runOnUiThread(new Runnable() {
                    @Override public void run() {
                        if (web != null) web.reload();
                    }
                });
            }
        }).start();
    }

    private static InputStream quiet(File f) {
        try { return new FileInputStream(f); } catch (Exception e) { return null; }
    }

    /** Stream one URL into dest. Returns true only for a whole, readable dataset. */
    private boolean download(String url, File dest, boolean gzip) {
        HttpURLConnection c = null;
        FileOutputStream out = null;
        InputStream in = null;
        try {
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(20000);
            c.setReadTimeout(90000);
            c.setRequestProperty("Accept-Encoding", "identity");
            if (c.getResponseCode() != 200) return false;
            in = c.getInputStream();
            if (gzip) in = new java.util.zip.GZIPInputStream(in, 65536);
            out = new FileOutputStream(dest);
            byte[] buf = new byte[65536];
            long total = 0;
            int n;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
                total += n;
            }
            out.flush();
            return total > MIN_DATASET_BYTES;
        } catch (Exception e) {
            return false;
        } finally {
            try { if (out != null) out.close(); } catch (Exception ignored) { }
            try { if (in != null) in.close(); } catch (Exception ignored) { }
            if (c != null) c.disconnect();
        }
    }

    private static String readAll(InputStream in) {
        try {
            ByteArrayOutputStream bos = new ByteArrayOutputStream();
            byte[] buf = new byte[65536];
            int n;
            while ((n = in.read(buf)) > 0) bos.write(buf, 0, n);
            return new String(bos.toByteArray(), "UTF-8");
        } catch (Exception e) {
            return null;
        }
    }

    /** Anything that is not the app's own page goes to the phone's browser. */
    private boolean openExternally(Uri uri) {
        if (uri == null) return true;
        String scheme = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase();
        String host = uri.getHost() == null ? "" : uri.getHost();
        if (host.equals("appassets.local")) return false;
        if (!scheme.equals("http") && !scheme.equals("https")) {
            say(getString(R.string.link_unsupported));
            return true;
        }
        try {
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        } catch (ActivityNotFoundException e) {
            say(getString(R.string.no_browser));
        } catch (Throwable t) {
            say(getString(R.string.link_failed));
        }
        return true;
    }

    private static Uri parseUrl(String url) {
        try {
            return Uri.parse(url);
        } catch (Throwable t) {
            return null;
        }
    }

    private void say(final String message) {
        runOnUiThread(new Runnable() {
            @Override public void run() {
                try {
                    Toast.makeText(MainActivity.this, message, Toast.LENGTH_SHORT).show();
                } catch (Throwable ignored) {
                }
            }
        });
    }

    @Override
    public void onBackPressed() {
        // If a category or a search is open, Back closes it and stays in the app.
        // Only at the top of the page does Back leave.
        if (web != null && pageCanGoBack) {
            pageCanGoBack = false;
            try {
                web.evaluateJavascript("window.MP_back&&window.MP_back()", null);
                return;
            } catch (Throwable ignored) {
            }
        }
        finish();
    }
}
