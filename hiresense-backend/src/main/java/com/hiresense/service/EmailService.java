package com.hiresense.service;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class EmailService {

    private final JavaMailSender mailSender;

    @Value("${spring.mail.username}")
    private String fromEmail;

    public void sendPasswordResetEmail(String toEmail, String resetLink) {
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

            helper.setFrom(fromEmail);
            helper.setTo(toEmail);
            helper.setSubject("HireSense AI - Password Reset Request");

            String htmlContent = """
                <!DOCTYPE html>
                <html>
                <head>
                  <meta charset="UTF-8" />
                </head>
                <body style="margin:0; padding:0; background-color:#f4f6f9; font-family:Arial, sans-serif;">
                  <table width="100%%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
                    <tr>
                      <td align="center">
                        <table width="520" cellpadding="0" cellspacing="0" style="background:#ffffff; border-radius:12px; overflow:hidden; box-shadow:0 4px 12px rgba(0,0,0,0.08);">
                          <tr>
                            <td style="background:linear-gradient(135deg, #4f46e5, #7c3aed); padding:28px 32px; text-align:center;">
                              <h1 style="margin:0; color:#ffffff; font-size:24px; letter-spacing:0.5px;">HireSense AI</h1>
                              <p style="margin:6px 0 0; color:#e0e7ff; font-size:13px;">AI-Powered Resume Screening &amp; Insights</p>
                            </td>
                          </tr>
                          <tr>
                            <td style="padding:32px; color:#1f2937;">
                              <h2 style="margin:0 0 12px; font-size:20px; color:#111827;">Reset Your Password</h2>
                              <p style="margin:0 0 16px; font-size:14px; line-height:1.6; color:#4b5563;">
                                We received a request to reset the password for your <strong>HireSense AI</strong> account.
                                Click the button below to choose a new password. This link is valid for <strong>15 minutes</strong>.
                              </p>
                              <div style="text-align:center; margin:28px 0;">
                                <a href="%s"
                                   style="display:inline-block; background-color:#4f46e5; color:#ffffff; text-decoration:none; padding:12px 28px; border-radius:8px; font-weight:bold; font-size:14px;">
                                  Reset Password
                                </a>
                              </div>
                              <p style="margin:0 0 8px; font-size:12px; color:#6b7280;">
                                Or copy and paste this link into your browser:
                              </p>
                              <p style="margin:0 0 20px; font-size:12px; word-break:break-all;">
                                <a href="%s" style="color:#4f46e5;">%s</a>
                              </p>
                              <p style="margin:0; font-size:13px; color:#6b7280; line-height:1.5;">
                                If you didn't request a password reset, you can safely ignore this email. Your password will remain unchanged.
                              </p>
                            </td>
                          </tr>
                          <tr>
                            <td style="background:#f9fafb; padding:16px 32px; text-align:center; font-size:12px; color:#9ca3af; border-top:1px solid #e5e7eb;">
                              &copy; 2026 HireSense AI. All rights reserved.
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                  </table>
                </body>
                </html>
                """.formatted(resetLink, resetLink, resetLink);

            helper.setText(htmlContent, true);
            mailSender.send(message);
        } catch (MessagingException e) {
            throw new RuntimeException("Failed to send password reset email", e);
        }
    }

    public void sendVerificationOtpEmail(String toEmail, String otp) {
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

            helper.setFrom(fromEmail);
            helper.setTo(toEmail);
            helper.setSubject("HireSense AI - Verify Your Email Address");

            String htmlContent = """
                <!DOCTYPE html>
                <html>
                <head>
                  <meta charset="UTF-8" />
                </head>
                <body style="margin:0; padding:0; background-color:#f4f6f9; font-family:Arial, sans-serif;">
                  <table width="100%%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
                    <tr>
                      <td align="center">
                        <table width="520" cellpadding="0" cellspacing="0" style="background:#ffffff; border-radius:12px; overflow:hidden; box-shadow:0 4px 12px rgba(0,0,0,0.08);">
                          <tr>
                            <td style="background:linear-gradient(135deg, #4f46e5, #7c3aed); padding:28px 32px; text-align:center;">
                              <h1 style="margin:0; color:#ffffff; font-size:24px; letter-spacing:0.5px;">HireSense AI</h1>
                              <p style="margin:6px 0 0; color:#e0e7ff; font-size:13px;">AI-Powered Resume Screening &amp; Insights</p>
                            </td>
                          </tr>
                          <tr>
                            <td style="padding:32px; color:#1f2937;">
                              <h2 style="margin:0 0 12px; font-size:20px; color:#111827;">Verify Your Email</h2>
                              <p style="margin:0 0 16px; font-size:14px; line-height:1.6; color:#4b5563;">
                                Thank you for registering with <strong>HireSense AI</strong>.
                                Use the 6-digit verification code below to activate your account. This code is valid for <strong>10 minutes</strong>.
                              </p>
                              <div style="text-align:center; margin:28px 0;">
                                <span style="display:inline-block; background-color:#f3f4f6; color:#4f46e5; padding:14px 28px; border-radius:8px; font-weight:bold; font-size:28px; letter-spacing:8px; border:1px solid #e5e7eb;">
                                  %s
                                </span>
                              </div>
                              <p style="margin:0; font-size:13px; color:#6b7280; line-height:1.5;">
                                If you didn't create an account, you can safely ignore this email.
                              </p>
                            </td>
                          </tr>
                          <tr>
                            <td style="background:#f9fafb; padding:16px 32px; text-align:center; font-size:12px; color:#9ca3af; border-top:1px solid #e5e7eb;">
                              &copy; 2026 HireSense AI. All rights reserved.
                            </td>
                          </tr>
                        </table>
                      </td>
                    </tr>
                  </table>
                </body>
                </html>
                """.formatted(otp);

            helper.setText(htmlContent, true);
            mailSender.send(message);
        } catch (MessagingException e) {
            throw new RuntimeException("Failed to send verification email", e);
        }
    }
}