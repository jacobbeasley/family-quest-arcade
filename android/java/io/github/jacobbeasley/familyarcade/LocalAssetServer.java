package io.github.jacobbeasley.familyarcade;

import android.content.res.AssetManager;
import org.json.JSONObject;
import java.io.BufferedInputStream;
import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Lightweight, 100% offline loopback HTTP/1.1 asset server (127.0.0.1).
 * Serves all 14 Family Quest Arcade web apps from assets/www/ on a single origin so
 * ES modules, shared localStorage (Family Star Trophy Room), and audio Range streaming
 * work identically across Android 5.0 (API 21) through Android 15 (API 35).
 */
public class LocalAssetServer {
    private final AssetManager assets;
    private final Map<String, String> dedupMap = new HashMap<String, String>();
    private final ExecutorService pool = Executors.newCachedThreadPool();
    private ServerSocket serverSocket;
    private volatile boolean running = false;
    private int port = 18427;

    public LocalAssetServer(AssetManager assets) {
        this.assets = assets;
        loadDedupManifest();
    }

    private void loadDedupManifest() {
        InputStream in = null;
        try {
            in = assets.open("www/_manifest.json");
            byte[] data = readAllBytes(in);
            JSONObject obj = new JSONObject(new String(data, "UTF-8"));
            Iterator<String> keys = obj.keys();
            while (keys.hasNext()) {
                String k = keys.next();
                dedupMap.put(k, obj.getString(k));
            }
        } catch (Exception ignored) {
            // Optional manifest; falls back to direct asset lookup
        } finally {
            closeQuietly(in);
        }
    }

    public int start() throws IOException {
        try {
            serverSocket = new ServerSocket(18427, 50, InetAddress.getByName("127.0.0.1"));
        } catch (IOException e) {
            serverSocket = new ServerSocket(0, 50, InetAddress.getByName("127.0.0.1"));
        }
        port = serverSocket.getLocalPort();
        running = true;
        Thread acceptThread = new Thread(new Runnable() {
            @Override
            public void run() {
                while (running && serverSocket != null && !serverSocket.isClosed()) {
                    try {
                        final Socket client = serverSocket.accept();
                        pool.execute(new Runnable() {
                            @Override
                            public void run() {
                                handleClient(client);
                            }
                        });
                    } catch (IOException ignored) {
                        if (!running) break;
                    }
                }
            }
        }, "FqaAssetServer");
        acceptThread.setDaemon(true);
        acceptThread.start();
        return port;
    }

    public int getPort() {
        return port;
    }

    public void stop() {
        running = false;
        try {
            if (serverSocket != null) serverSocket.close();
        } catch (IOException ignored) {}
        pool.shutdownNow();
    }

    private void handleClient(Socket socket) {
        try {
            socket.setSoTimeout(8000);
            BufferedReader reader = new BufferedReader(new InputStreamReader(socket.getInputStream(), "UTF-8"));
            String requestLine = reader.readLine();
            if (requestLine == null || requestLine.isEmpty()) return;

            String[] parts = requestLine.split(" ");
            if (parts.length < 2) return;
            String method = parts[0];
            String rawTarget = parts[1];

            String rangeHeader = null;
            String line;
            while ((line = reader.readLine()) != null && !line.isEmpty()) {
                if (line.toLowerCase(Locale.US).startsWith("range:")) {
                    rangeHeader = line.substring(6).trim();
                }
            }

            int qIdx = rawTarget.indexOf('?');
            String pathOnly = qIdx >= 0 ? rawTarget.substring(0, qIdx) : rawTarget;
            pathOnly = URLDecoder.decode(pathOnly, "UTF-8");

            // Normalize root & directory paths
            if (pathOnly.equals("/") || pathOnly.isEmpty()) {
                sendRedirect(socket.getOutputStream(), "/family-quest-arcade/");
                return;
            }
            if (pathOnly.contains("..")) {
                sendStatus(socket.getOutputStream(), 403, "Forbidden");
                return;
            }

            String relPath = pathOnly.startsWith("/") ? pathOnly.substring(1) : pathOnly;
            if (relPath.endsWith("/")) {
                relPath = relPath + "index.html";
            }

            // Try exact path, then directory/index.html redirect if needed
            String assetPath = resolveAssetPath(relPath);
            if (assetPath == null && !relPath.contains(".")) {
                String asIndex = resolveAssetPath(relPath + "/index.html");
                if (asIndex != null) {
                    sendRedirect(socket.getOutputStream(), "/" + relPath + "/");
                    return;
                }
            }

            if (assetPath == null) {
                sendStatus(socket.getOutputStream(), 404, "Not Found");
                return;
            }

            byte[] content = readAssetBytes(assetPath);
            if (content == null) {
                sendStatus(socket.getOutputStream(), 404, "Not Found");
                return;
            }

            String mime = guessMime(relPath);
            OutputStream out = socket.getOutputStream();

            if (rangeHeader != null && rangeHeader.startsWith("bytes=")) {
                sendPartialResponse(out, content, mime, rangeHeader, "HEAD".equalsIgnoreCase(method));
            } else {
                StringBuilder hdr = new StringBuilder();
                hdr.append("HTTP/1.1 200 OK\r\n");
                hdr.append("Content-Type: ").append(mime).append("\r\n");
                hdr.append("Content-Length: ").append(content.length).append("\r\n");
                hdr.append("Accept-Ranges: bytes\r\n");
                hdr.append("Cache-Control: no-cache\r\n");
                hdr.append("Connection: close\r\n\r\n");
                out.write(hdr.toString().getBytes("UTF-8"));
                if (!"HEAD".equalsIgnoreCase(method)) {
                    out.write(content);
                }
                out.flush();
            }
        } catch (Exception ignored) {
        } finally {
            try { socket.close(); } catch (IOException ignored) {}
        }
    }

    private void sendPartialResponse(OutputStream out, byte[] content, String mime, String rangeHeader, boolean headOnly) throws IOException {
        int total = content.length;
        String spec = rangeHeader.substring(6).trim();
        int dash = spec.indexOf('-');
        int start = 0;
        int end = total - 1;
        try {
            if (dash > 0) start = Integer.parseInt(spec.substring(0, dash).trim());
            if (dash >= 0 && dash < spec.length() - 1) end = Integer.parseInt(spec.substring(dash + 1).trim());
        } catch (NumberFormatException ignored) {}
        if (start < 0) start = 0;
        if (end >= total) end = total - 1;
        if (start > end) {
            sendStatus(out, 416, "Range Not Satisfiable");
            return;
        }
        int len = end - start + 1;
        StringBuilder hdr = new StringBuilder();
        hdr.append("HTTP/1.1 206 Partial Content\r\n");
        hdr.append("Content-Type: ").append(mime).append("\r\n");
        hdr.append("Content-Range: bytes ").append(start).append("-").append(end).append("/").append(total).append("\r\n");
        hdr.append("Content-Length: ").append(len).append("\r\n");
        hdr.append("Accept-Ranges: bytes\r\n");
        hdr.append("Connection: close\r\n\r\n");
        out.write(hdr.toString().getBytes("UTF-8"));
        if (!headOnly) {
            out.write(content, start, len);
        }
        out.flush();
    }

    private String resolveAssetPath(String relPath) {
        String mapped = dedupMap.get(relPath);
        if (mapped != null) {
            return "www/" + mapped;
        }
        String direct = "www/" + relPath;
        InputStream test = null;
        try {
            test = assets.open(direct);
            return direct;
        } catch (IOException e) {
            return null;
        } finally {
            closeQuietly(test);
        }
    }

    private byte[] readAssetBytes(String assetPath) {
        InputStream in = null;
        try {
            in = new BufferedInputStream(assets.open(assetPath));
            return readAllBytes(in);
        } catch (IOException e) {
            return null;
        } finally {
            closeQuietly(in);
        }
    }

    private static byte[] readAllBytes(InputStream in) throws IOException {
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) != -1) {
            bos.write(buf, 0, n);
        }
        return bos.toByteArray();
    }

    private static void sendRedirect(OutputStream out, String location) throws IOException {
        String resp = "HTTP/1.1 302 Found\r\nLocation: " + location + "\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
        out.write(resp.getBytes("UTF-8"));
        out.flush();
    }

    private static void sendStatus(OutputStream out, int code, String msg) throws IOException {
        byte[] body = (code + " " + msg).getBytes("UTF-8");
        String resp = "HTTP/1.1 " + code + " " + msg + "\r\nContent-Type: text/plain\r\nContent-Length: " + body.length + "\r\nConnection: close\r\n\r\n";
        out.write(resp.getBytes("UTF-8"));
        out.write(body);
        out.flush();
    }

    private static String guessMime(String path) {
        String p = path.toLowerCase(Locale.US);
        if (p.endsWith(".html") || p.endsWith(".htm")) return "text/html; charset=utf-8";
        if (p.endsWith(".js") || p.endsWith(".mjs")) return "application/javascript; charset=utf-8";
        if (p.endsWith(".css")) return "text/css; charset=utf-8";
        if (p.endsWith(".json") || p.endsWith(".webmanifest")) return "application/json; charset=utf-8";
        if (p.endsWith(".svg")) return "image/svg+xml";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
        if (p.endsWith(".gif")) return "image/gif";
        if (p.endsWith(".webp")) return "image/webp";
        if (p.endsWith(".mp3")) return "audio/mpeg";
        if (p.endsWith(".ogg")) return "audio/ogg";
        if (p.endsWith(".wav")) return "audio/wav";
        if (p.endsWith(".md")) return "text/markdown; charset=utf-8";
        if (p.endsWith(".woff2")) return "font/woff2";
        return "application/octet-stream";
    }

    private static void closeQuietly(InputStream in) {
        if (in != null) {
            try { in.close(); } catch (IOException ignored) {}
        }
    }
}
