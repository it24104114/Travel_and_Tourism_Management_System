package com.tourism.chatbot.controller;

import com.tourism.chatbot.dto.ChatMessageRequest;
import com.tourism.chatbot.dto.ChatMessageResponse;
import com.tourism.chatbot.service.ChatbotService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/public/chatbot")
@Validated
public class ChatbotController {

    private final ChatbotService chatbotService;

    public ChatbotController(ChatbotService chatbotService) {
        this.chatbotService = chatbotService;
    }

    @PostMapping("/messages")
    public ChatMessageResponse createMessage(@Valid @RequestBody ChatMessageRequest request) {
        return chatbotService.saveMessage(request);
    }

    @GetMapping("/messages")
    public List<ChatMessageResponse> getMessages(
            @RequestParam @NotBlank String sessionId,
            @RequestParam(required = false) Long userId
    ) {
        return chatbotService.getMessages(sessionId, userId);
    }
}
