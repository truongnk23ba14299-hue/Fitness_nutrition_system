package com.fitness.service.auth;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.HtmlUtils;

import java.io.UnsupportedEncodingException;

/**
 * Dịch vụ gửi email OTP qua Gmail SMTP (JavaMailSender).
 * Tự động chuyển sang ghi log console khi chạy dev/test mà chưa cấu hình MAIL_USERNAME / MAIL_PASSWORD.
 */
@Slf4j
@Service
public class EmailService {

    private final ObjectProvider<JavaMailSender> mailSenderProvider;
    private final String mailUsername;
    private final String mailPassword;
    private final String mailFrom;
    private final String mailFromName;
    private final boolean devLogOnly;

    public EmailService(
            ObjectProvider<JavaMailSender> mailSenderProvider,
            @Value("${spring.mail.username:}") String mailUsername,
            @Value("${spring.mail.password:}") String mailPassword,
            @Value("${app.mail.from:}") String mailFrom,
            @Value("${app.mail.from-name:FitLife Gym & Nutrition}") String mailFromName,
            @Value("${app.mail.dev-log-only:false}") boolean devLogOnly
    ) {
        this.mailSenderProvider = mailSenderProvider;
        this.mailUsername = mailUsername == null ? "" : mailUsername.trim();
        this.mailPassword = mailPassword == null ? "" : mailPassword.trim();
        this.mailFrom = mailFrom == null ? "" : mailFrom.trim();
        this.mailFromName = (mailFromName == null || mailFromName.isBlank())
                ? "FitLife Gym & Nutrition"
                : mailFromName.trim();
        this.devLogOnly = devLogOnly;
    }

    public void sendRegistrationOtp(String toEmail, String fullName, String otpCode, int expireMinutes) {
        String subject = "[FitLife] Account registration verification code: " + otpCode;
        String html = buildOtpEmailHtml(
                fullName,
                "Verify your registration email",
                "Thank you for registering an account at FitLife Gym &amp; Nutrition. Please enter the 6-digit OTP code below to complete activation:",
                otpCode,
                expireMinutes
        );
        sendHtmlEmail("REGISTER_OTP", toEmail, subject, html, otpCode, expireMinutes);
    }

    public void sendPasswordResetOtp(String toEmail, String fullName, String otpCode, int expireMinutes) {
        String subject = "[FitLife] Password reset OTP code: " + otpCode;
        String html = buildOtpEmailHtml(
                fullName,
                "Reset your account password",
                "We received a request to reset the password for your FitLife account. Enter the 6-digit OTP code below to continue:",
                otpCode,
                expireMinutes
        );
        sendHtmlEmail("RESET_PASSWORD_OTP", toEmail, subject, html, otpCode, expireMinutes);
    }

    private void sendHtmlEmail(String tag,
                               String toEmail,
                               String subject,
                               String htmlBody,
                               String otpCode,
                               int expireMinutes) {
        JavaMailSender sender = mailSenderProvider.getIfAvailable();
        if (devLogOnly || mailUsername.isBlank() || mailPassword.isBlank() || sender == null) {
            log.info("[DEV MAIL][{}] To={} | OTP={} | Expires={}m (SMTP not configured or dev-log-only enabled)",
                    tag, toEmail, otpCode, expireMinutes);
            return;
        }

        String fromAddress = (!mailFrom.isBlank() && mailFrom.contains("@")) ? mailFrom : mailUsername;
        if (!mailFrom.isBlank() && !mailFrom.contains("@")) {
            log.warn("[MAIL CONFIG] app.mail.from='{}' is invalid, falling back to spring.mail.username='{}'", mailFrom, mailUsername);
        }
        try {
            MimeMessage message = sender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, "UTF-8");
            helper.setFrom(fromAddress, mailFromName);
            helper.setTo(toEmail);
            helper.setSubject(subject);
            helper.setText(htmlBody, true);
            sender.send(message);
            log.info("[MAIL SENT][{}] To={}", tag, toEmail);
        } catch (MailException | MessagingException | UnsupportedEncodingException ex) {
            log.error("[MAIL FAILED][{}] To={} | Error={}", tag, toEmail, ex.getMessage(), ex);
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Unable to send the verification email right now. Please try again later."
            );
        }
    }

    private String buildOtpEmailHtml(String fullName,
                                     String heading,
                                     String introText,
                                     String otpCode,
                                     int expireMinutes) {
        String safeName = (fullName == null || fullName.isBlank())
                ? "there"
                : HtmlUtils.htmlEscape(fullName.trim());
        String safeOtp = HtmlUtils.htmlEscape(otpCode);

        return """
                <!DOCTYPE html>
                <html lang="en">
                <body style="margin:0;padding:0;background-color:#f4f4f5;font-family:Arial,Helvetica,sans-serif;color:#18181b;">
                  <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
                    <tr>
                      <td align="center">
                        <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#ffffff;border-radius:16px;border:1px solid #e4e4e7;overflow:hidden;">
                          <tr>
                            <td style="background:#18181b;padding:20px 28px;">
                              <span style="display:inline-block;font-size:20px;font-weight:800;color:#ffffff;letter-spacing:0.5px;">
                                FIT<span style="color:#f97316;">LIFE</span>
                              </span>
                            </td>
                          </tr>
                          <tr>
                            <td style="padding:28px;">
                              <h2 style="margin:0 0 12px;font-size:20px;color:#18181b;">%s</h2>
                              <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#3f3f46;">
                                Hello <strong>%s</strong>,
                              </p>
                              <p style="margin:0 0 22px;font-size:14px;line-height:1.6;color:#3f3f46;">
                                %s
                              </p>
                              <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:12px;padding:18px;text-align:center;margin-bottom:22px;">
                                <div style="font-size:12px;text-transform:uppercase;letter-spacing:1.2px;color:#9a3412;font-weight:700;margin-bottom:6px;">
                                  Verification code (OTP)
                                </div>
                                <div style="font-size:34px;font-weight:800;letter-spacing:8px;color:#ea580c;font-family:'Courier New',monospace;">
                                  %s
                                </div>
                              </div>
                              <p style="margin:0 0 10px;font-size:13px;line-height:1.6;color:#52525b;">
                                This code is valid for <strong>%d minutes</strong> and can only be used once.
                              </p>
                              <p style="margin:0;font-size:12px;line-height:1.6;color:#71717a;">
                                If you did not make this request, please ignore this email and do not share the code with anyone.
                              </p>
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                  </table>
                </body>
                </html>
                """.formatted(heading, safeName, introText, safeOtp, expireMinutes);
    }
}
