package com.tourism.chatbot.controller;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

@RestController
@RequestMapping("/api/public/chatbot")
public class AiChatProxyController {

    private static final String FALLBACK_RESPONSE =
            "{\"text\":\"AI assistant is temporarily unavailable. I can still help with booking "
            + "guidance and travel FAQs via our support team.\","
            + "\"intent\":\"FAQ\","
            + "\"structuredData\":null,"
            + "\"quickActions\":[\"Recommend me a trip\",\"Help with booking\",\"Contact support\"]}";

    private static final int MAX_BODY_BYTES = 16_384;

    private final RestTemplate restTemplate;
    private final String mlBaseUrl;

    public AiChatProxyController(
            RestTemplate restTemplate,
            @Value("${finance.ml.base-url}") String mlBaseUrl) {
        this.restTemplate = restTemplate;
        this.mlBaseUrl = mlBaseUrl;
    }

    /**
     * Proxy POST /api/public/chatbot/ai-chat → ML service POST /ai/chat.
     * The request body is forwarded as-is; the ML service owns validation.
     */
    @PostMapping("/ai-chat")
    public ResponseEntity<String> proxyAiChat(@RequestBody String body) {

        // Basic body size guard
        if (body == null || body.length() > MAX_BODY_BYTES) {
            return ResponseEntity.badRequest()
                    .contentType(MediaType.APPLICATION_JSON)
                    .body("{\"error\":\"Request body too large or empty\"}");
        }

        String targetUrl = mlBaseUrl + "/ai/chat";

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        HttpEntity<String> entity = new HttpEntity<>(body, headers);

        try {
            ResponseEntity<String> mlResponse =
                    restTemplate.postForEntity(targetUrl, entity, String.class);

            return ResponseEntity.status(mlResponse.getStatusCode())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(mlResponse.getBody());

        } catch (RestClientException e) {
            return ResponseEntity.ok()
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(FALLBACK_RESPONSE);
        }
    }
}
