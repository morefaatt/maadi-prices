package com.instinct.maadiprices;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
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

    /** Public dataset URL. Empty means the app runs on its bundled copy only. */
    private static final String REMOTE_URL = "https://raw.githubusercontent.com/morefaatt/maadi-prices/main/data/data.json";

    private static final String ORIGIN = "https://appassets.local/";
    private static final String CACHE_FILE = "dataset.json";
    private static final long STALE_AFTER_MS = 36L * 60L * 60L * 1000L;

    private WebView web;
    private volatile boolean refreshed = false;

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
        File f = new File(getFilesDir(), CACHE_FILE);
        InputStream in;
        if (f.exists() && f.length() > 1000) {
            in = new FileInputStream(f);
            long ageMs = System.currentTimeMillis() - f.lastModified();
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

    private void fetchRemote() {
        new Thread(new Runnable() {
            @Override public void run() {
                HttpURLConnection c = null;
                try {
                    URL u = new URL(REMOTE_URL);
                    c = (HttpURLConnection) u.openConnection();
                    c.setConnectTimeout(15000);
                    c.setReadTimeout(30000);
                    c.setRequestProperty("Accept-Encoding", "identity");
                    if (c.getResponseCode() != 200) return;
                    String body = readAll(c.getInputStream());
                    if (body == null || body.length() < 1000) return;
                    FileOutputStream out = new FileOutputStream(new File(getFilesDir(), CACHE_FILE));
                    out.write(body.getBytes("UTF-8"));
                    out.close();
                    runOnUiThread(new Runnable() {
                        @Override public void run() {
                            if (web != null) web.reload();
                        }
                    });
                } catch (Exception ignored) {
                } finally {
                    if (c != null) c.disconnect();
                }
            }
        }).start();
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
        finish();
    }
}
