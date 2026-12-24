package com.fitness.service.common;

import com.fitness.dto.common.FileUploadResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

@Service
public class FileStorageService {

    private static final Logger log = LoggerFactory.getLogger(FileStorageService.class);

    public static final String GOOGLE_AVATAR_PREFIX = "google-avatar-";
    private static final int MAX_GOOGLE_AVATAR_BYTES = 2 * 1024 * 1024;
    private static final Duration CONNECT_TIMEOUT = Duration.ofSeconds(3);
    private static final Duration REQUEST_TIMEOUT = Duration.ofSeconds(5);

    private final Path uploadDir;
    private volatile HttpClient httpClient;
    private static final List<String> ALLOWED_EXTENSIONS = Arrays.asList(".jpg", ".jpeg", ".png", ".webp", ".gif");

    private HttpClient getHttpClient() {
        HttpClient client = this.httpClient;
        if (client == null) {
            synchronized (this) {
                client = this.httpClient;
                if (client == null) {
                    client = HttpClient.newBuilder()
                            .connectTimeout(CONNECT_TIMEOUT)
                            .followRedirects(HttpClient.Redirect.NORMAL)
                            .build();
                    this.httpClient = client;
                }
            }
        }
        return client;
    }

    public FileStorageService(@Value("${app.upload.dir:uploads}") String uploadDirectory) {
        this.uploadDir = Paths.get(uploadDirectory).toAbsolutePath().normalize();
        try {
            Files.createDirectories(uploadDir);
        } catch (IOException ex) {
            throw new RuntimeException("Could not initialize upload storage directory!", ex);
        }
    }

    /**
- Checks whether the host belongs to Google's official avatar CDN (prevents SSRF).
     */
    public static boolean isTrustedGoogleAvatarHost(String host) {
        if (host == null || host.isBlank()) {
            return false;
        }
        String normalized = host.trim().toLowerCase(Locale.ROOT);
        return normalized.equals("googleusercontent.com")
                || normalized.endsWith(".googleusercontent.com")
                || normalized.equals("ggpht.com")
                || normalized.endsWith(".ggpht.com");
    }

    /**
- Downloads and stores the Google avatar into the /uploads/ directory for reliable display,
- preventing hotlink/Referer blocking from Google CDN; falls back to the original URL if download fails.
     */
    public String storeGoogleAvatar(String googleId, String pictureUrl) {
        if (pictureUrl == null || pictureUrl.isBlank()) {
            return null;
        }

        String trimmedUrl = pictureUrl.trim();
        URI uri;
        try {
            uri = URI.create(trimmedUrl);
        } catch (IllegalArgumentException ex) {
            log.warn("Invalid Google avatar URL: {}", ex.getMessage());
            return trimmedUrl;
        }

        if (!"https".equalsIgnoreCase(uri.getScheme()) || !isTrustedGoogleAvatarHost(uri.getHost())) {
            return trimmedUrl;
        }

        String urlHash = sha256HexPrefix(trimmedUrl, 12);
        String safeGoogleId = sanitizeGoogleId(googleId, urlHash);
        String basePrefix = GOOGLE_AVATAR_PREFIX + safeGoogleId + "-" + urlHash;

        try {
            Optional<String> existing = findExistingGoogleAvatar(basePrefix);
            if (existing.isPresent()) {
                return existing.get();
            }

            DownloadedImage downloaded = downloadGoogleAvatarWithFallback(trimmedUrl);
            if (downloaded == null) {
                return trimmedUrl;
            }

            String fileName = basePrefix + downloaded.extension();
            Path targetLocation = this.uploadDir.resolve(fileName);
            Files.write(targetLocation, downloaded.bytes(), StandardOpenOption.CREATE, StandardOpenOption.TRUNCATE_EXISTING);
            cleanupOldGoogleAvatars(safeGoogleId, fileName);
            return "/uploads/" + fileName;
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            log.warn("Interrupted while downloading Google avatar for user {}", safeGoogleId);
            return trimmedUrl;
        } catch (IOException | IllegalArgumentException ex) {
            log.warn("Could not save Google avatar for user {}: {}", safeGoogleId, ex.getMessage());
            return trimmedUrl;
        }
    }

    private Optional<String> findExistingGoogleAvatar(String basePrefix) throws IOException {
        try (DirectoryStream<Path> stream = Files.newDirectoryStream(uploadDir, basePrefix + ".*")) {
            for (Path candidate : stream) {
                if (Files.isRegularFile(candidate) && Files.size(candidate) > 0) {
                    String name = candidate.getFileName().toString();
                    int dot = name.lastIndexOf('.');
                    if (dot > 0 && ALLOWED_EXTENSIONS.contains(name.substring(dot).toLowerCase(Locale.ROOT))) {
                        return Optional.of("/uploads/" + name);
                    }
                }
            }
        }
        return Optional.empty();
    }

    private DownloadedImage downloadGoogleAvatarWithFallback(String trimmedUrl) throws IOException, InterruptedException {
        if (trimmedUrl.endsWith("=s96-c")) {
            String highResUrl = trimmedUrl.substring(0, trimmedUrl.length() - "=s96-c".length()) + "=s256-c";
            DownloadedImage highRes = downloadImageBytes(highResUrl);
            if (highRes != null) {
                return highRes;
            }
        }
        return downloadImageBytes(trimmedUrl);
    }

    private DownloadedImage downloadImageBytes(String url) throws IOException, InterruptedException {
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(REQUEST_TIMEOUT)
                .header("Accept", "image/*")
                .GET()
                .build();

        HttpResponse<InputStream> response = getHttpClient().send(request, HttpResponse.BodyHandlers.ofInputStream());
        try (InputStream bodyStream = response.body()) {
            if (response.statusCode() != 200) {
                return null;
            }

            String contentType = response.headers().firstValue("Content-Type").orElse("");
            String extension = resolveExtensionFromContentType(contentType);
            if (extension == null) {
                return null;
            }

            byte[] bytes = readLimitedBytes(bodyStream, MAX_GOOGLE_AVATAR_BYTES);
            if (bytes == null || bytes.length == 0) {
                return null;
            }

            return new DownloadedImage(bytes, extension);
        }
    }

    private byte[] readLimitedBytes(InputStream in, int maxBytes) throws IOException {
        ByteArrayOutputStream buffer = new ByteArrayOutputStream();
        byte[] chunk = new byte[8192];
        int total = 0;
        int read;
        while ((read = in.read(chunk)) != -1) {
            total += read;
            if (total > maxBytes) {
                return null;
            }
            buffer.write(chunk, 0, read);
        }
        return buffer.toByteArray();
    }

    private String resolveExtensionFromContentType(String contentType) {
        if (contentType == null || contentType.isBlank()) {
            return null;
        }
        String mime = contentType.split(";")[0].trim().toLowerCase(Locale.ROOT);
        if (!mime.startsWith("image/")) {
            return null;
        }
        return switch (mime) {
            case "image/png" -> ".png";
            case "image/webp" -> ".webp";
            case "image/gif" -> ".gif";
            default -> ".jpg";
        };
    }

    private void cleanupOldGoogleAvatars(String safeGoogleId, String keepFileName) {
        String userPrefix = GOOGLE_AVATAR_PREFIX + safeGoogleId + "-";
        try (DirectoryStream<Path> stream = Files.newDirectoryStream(uploadDir, userPrefix + "*")) {
            for (Path candidate : stream) {
                String name = candidate.getFileName().toString();
                if (!name.equals(keepFileName) && Files.isRegularFile(candidate)) {
                    Files.deleteIfExists(candidate);
                }
            }
        } catch (IOException ex) {
            log.warn("Could not clean up old Google avatars for user {}: {}", safeGoogleId, ex.getMessage());
        }
    }

    private String sanitizeGoogleId(String googleId, String fallbackHash) {
        if (googleId == null) {
            return fallbackHash;
        }
        String cleaned = googleId.replaceAll("[^a-zA-Z0-9_-]", "");
        return cleaned.isEmpty() ? fallbackHash : cleaned;
    }

    private String sha256HexPrefix(String value, int hexChars) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(value.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(hexChars);
            for (int i = 0; i < hash.length && sb.length() < hexChars; i++) {
                String hex = Integer.toHexString(0xff & hash[i]);
                if (hex.length() == 1) {
                    sb.append('0');
                }
                sb.append(hex);
            }
            return sb.length() > hexChars ? sb.substring(0, hexChars) : sb.toString();
        } catch (NoSuchAlgorithmException ex) {
            return Integer.toHexString(value.hashCode());
        }
    }

    private record DownloadedImage(byte[] bytes, String extension) {}

    private static final int IMAGE_HEADER_BYTES = 12;

    /** Trả về đuôi chuẩn (.jpg/.png/.gif/.webp) theo magic bytes, hoặc null nếu không phải ảnh được hỗ trợ. */
    static String detectImageExtension(byte[] h) {
        if (h == null) {
            return null;
        }
        if (h.length >= 3 && (h[0] & 0xFF) == 0xFF && (h[1] & 0xFF) == 0xD8 && (h[2] & 0xFF) == 0xFF) {
            return ".jpg";
        }
        if (h.length >= 8 && (h[0] & 0xFF) == 0x89 && h[1] == 'P' && h[2] == 'N' && h[3] == 'G'
                && h[4] == 0x0D && h[5] == 0x0A && h[6] == 0x1A && h[7] == 0x0A) {
            return ".png";
        }
        if (h.length >= 6 && h[0] == 'G' && h[1] == 'I' && h[2] == 'F' && h[3] == '8'
                && (h[4] == '7' || h[4] == '9') && h[5] == 'a') {
            return ".gif";
        }
        if (h.length >= 12 && h[0] == 'R' && h[1] == 'I' && h[2] == 'F' && h[3] == 'F'
                && h[8] == 'W' && h[9] == 'E' && h[10] == 'B' && h[11] == 'P') {
            return ".webp";
        }
        return null;
    }

    private static boolean isSameImageFamily(String claimedExtension, String detectedExtension) {
        String claimed = ".jpeg".equals(claimedExtension) ? ".jpg" : claimedExtension;
        return claimed.equals(detectedExtension);
    }

    public FileUploadResponse storeFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please select a file to upload!");
        }

        String originalFilename = StringUtils.cleanPath(file.getOriginalFilename() != null ? file.getOriginalFilename() : "file");
        String extension = "";
        int dotIndex = originalFilename.lastIndexOf('.');
        if (dotIndex > 0) {
            extension = originalFilename.substring(dotIndex).toLowerCase();
        }

        if (!ALLOWED_EXTENSIONS.contains(extension)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only image files (.jpg, .jpeg, .png, .webp, .gif) are accepted!");
        }

        // Đuôi file do client tự khai báo nên không đáng tin: kiểm tra nội dung thật (magic bytes)
        // và lưu bằng đuôi tương ứng với định dạng phát hiện được.
        byte[] header;
        try (InputStream in = file.getInputStream()) {
            header = in.readNBytes(IMAGE_HEADER_BYTES);
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Could not read the uploaded file");
        }
        String detectedExtension = detectImageExtension(header);
        if (detectedExtension == null || !isSameImageFamily(extension, detectedExtension)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "File content is not a valid image matching its extension");
        }

        // Generate a unique file name to avoid overwriting
        String uniqueFileName = UUID.randomUUID() + detectedExtension;
        Path targetLocation = this.uploadDir.resolve(uniqueFileName);

        try (InputStream in = file.getInputStream()) {
            Files.copy(in, targetLocation, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException ex) {
            log.error("Could not save uploaded file {}", uniqueFileName, ex);
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Could not save file to server");
        }

        // Relative path for serving static images
        String fileUrl = "/uploads/" + uniqueFileName;

        return FileUploadResponse.builder()
                .fileName(uniqueFileName)
                .fileUrl(fileUrl)
                .fileType(file.getContentType())
                .size(file.getSize())
                .build();
    }
}