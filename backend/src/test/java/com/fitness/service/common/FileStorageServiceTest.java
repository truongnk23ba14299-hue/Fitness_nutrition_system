package com.fitness.service.common;

import com.fitness.dto.common.FileUploadResponse;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class FileStorageServiceTest {

    private static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0};
    private static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0, 0, 0, 0, 0, 0, 0, 0};
    private static final byte[] GIF = "GIF89a......".getBytes(StandardCharsets.US_ASCII);
    private static final byte[] WEBP = "RIFF....WEBP".getBytes(StandardCharsets.US_ASCII);

    @TempDir
    Path tempDir;

    private FileStorageService service() {
        return new FileStorageService(tempDir.toString());
    }

    private MockMultipartFile file(String name, byte[] content) {
        return new MockMultipartFile("file", name, "image/png", content);
    }

    @Test
    @DisplayName("UP-01: ảnh PNG/JPEG/GIF/WEBP hợp lệ -> lưu vào upload.dir với đúng đuôi")
    void storeFile_validImages_saved() {
        FileStorageService svc = service();

        assertThat(svc.storeFile(file("a.png", PNG)).getFileName()).endsWith(".png");
        assertThat(svc.storeFile(file("a.jpg", JPEG)).getFileName()).endsWith(".jpg");
        assertThat(svc.storeFile(file("a.jpeg", JPEG)).getFileName()).endsWith(".jpg");
        assertThat(svc.storeFile(file("a.gif", GIF)).getFileName()).endsWith(".gif");
        FileUploadResponse webp = svc.storeFile(file("a.webp", WEBP));

        assertThat(webp.getFileUrl()).startsWith("/uploads/").endsWith(".webp");
        assertThat(Files.exists(tempDir.resolve(webp.getFileName()))).isTrue();
    }

    @Test
    @DisplayName("UP-02: nội dung không phải ảnh nhưng đặt đuôi .png -> 400, không ghi file")
    void storeFile_fakeExtension_rejected() throws Exception {
        byte[] html = "<html><script>alert(1)</script></html>".getBytes(StandardCharsets.UTF_8);

        assertThatThrownBy(() -> service().storeFile(file("evil.png", html)))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode().value()).isEqualTo(400));
        try (var files = Files.list(tempDir)) {
            assertThat(files.count()).isZero();
        }
    }

    @Test
    @DisplayName("UP-03: đuôi không khớp định dạng thật (PNG đặt tên .jpg) -> 400")
    void storeFile_extensionMismatch_rejected() {
        assertThatThrownBy(() -> service().storeFile(file("a.jpg", PNG)))
                .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    @DisplayName("UP-04: đuôi không nằm trong whitelist (.svg, .html, không đuôi) -> 400")
    void storeFile_disallowedExtension_rejected() {
        assertThatThrownBy(() -> service().storeFile(file("a.svg", PNG))).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service().storeFile(file("a.html", PNG))).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service().storeFile(file("noext", PNG))).isInstanceOf(ResponseStatusException.class);
    }

    @Test
    @DisplayName("UP-05: file rỗng hoặc null -> 400")
    void storeFile_empty_rejected() {
        assertThatThrownBy(() -> service().storeFile(null)).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> service().storeFile(file("a.png", new byte[0])))
                .isInstanceOf(ResponseStatusException.class);
    }

    @Test
    @DisplayName("UP-06: file quá ngắn để có magic bytes -> 400")
    void storeFile_tooShort_rejected() {
        assertThatThrownBy(() -> service().storeFile(file("a.png", new byte[]{1, 2, 3})))
                .isInstanceOf(ResponseStatusException.class);
    }
}
