package com.kce.project.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CompletableFuture;

/**
 * Unified email service using Brevo HTTPS API in cloud deployments
 * (where SMTP ports are blocked) with JavaMailSender SMTP fallback locally.
 */
@Service
@RequiredArgsConstructor
public class EmailService {

    private final JavaMailSender mailSender;
    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    @Value("${brevo.api.key:}")
    private String brevoApiKey;

    @Value("${brevo.sender.email:disaster.iq8@gmail.com}")
    private String senderEmail;

    public void sendEmailAsync(String toEmail, String subject, String body) {
        CompletableFuture.runAsync(() -> {
            if (brevoApiKey != null && !brevoApiKey.isBlank()) {
                sendViaBrevo(toEmail, subject, body);
            } else {
                sendViaSmtp(toEmail, subject, body);
            }
        });
    }

    private void sendViaBrevo(String toEmail, String subject, String body) {
        try {
            Map<String, Object> payload = Map.of(
                    "sender", Map.of("name", "DisasterIQ", "email", senderEmail.trim()),
                    "to", List.of(Map.of("email", toEmail.trim())),
                    "subject", subject,
                    "textContent", body
            );
            String json = objectMapper.writeValueAsString(payload);

            HttpRequest request = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.brevo.com/v3/smtp/email"))
                    .timeout(Duration.ofSeconds(15))
                    .header("accept", "application/json")
                    .header("content-type", "application/json")
                    .header("api-key", brevoApiKey.trim())
                    .POST(HttpRequest.BodyPublishers.ofString(json))
                    .build();

            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 200 && response.statusCode() < 300) {
                System.out.println("[BREVO EMAIL SUCCESS] Sent email to " + toEmail);
            } else {
                System.err.println("[BREVO EMAIL ERROR] HTTP " + response.statusCode() + ": " + response.body());
            }
        } catch (Exception e) {
            System.err.println("[BREVO EMAIL ERROR] Failed to send email to " + toEmail + ": " + e.getMessage());
        }
    }

    private void sendViaSmtp(String toEmail, String subject, String body) {
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(senderEmail.trim());
            message.setTo(toEmail.trim());
            message.setSubject(subject);
            message.setText(body);
            mailSender.send(message);
            System.out.println("[SMTP EMAIL SUCCESS] Sent email to " + toEmail);
        } catch (Exception e) {
            System.err.println("[SMTP EMAIL ERROR] Failed to send email to " + toEmail + ": " + e.getMessage());
        }
    }
}
